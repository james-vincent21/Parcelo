import { ObjectId } from "mongodb";
import {
  SOCKET_EVENTS,
  SUPPORT_MAX_LENGTH,
  type SupportMessage,
  type SupportThread,
  type UserRole,
} from "@parcelo/shared";
import { HttpError } from "../../lib/http-error";
import { db } from "../../lib/mongo";
import { incrementWithTtl } from "../../lib/redis";
import { emitToAdmins, emitToUser, nudgeAdmins } from "../realtime";

/**
 * The support box: a customer or rider opens a conversation, Parcelo staff
 * answer it from the admin panel. Stored in MongoDB, pushed live.
 */
type ThreadDoc = {
  _id: ObjectId;
  userId: string;
  userName: string;
  userEmail: string;
  userRole: UserRole;
  subject: string;
  status: "open" | "closed";
  lastMessage: string;
  lastMessageAt: Date;
  unreadForStaff: number;
  unreadForUser: number;
  createdAt: Date;
};

type MessageDoc = {
  _id: ObjectId;
  threadId: string;
  senderId: string;
  from: "user" | "staff";
  senderName: string;
  body: string;
  at: Date;
};

const threads = () => db.collection<ThreadDoc>("support_threads");
const messages = () => db.collection<MessageDoc>("support_messages");

export async function ensureSupportIndexes(): Promise<void> {
  await threads().createIndex({ userId: 1, lastMessageAt: -1 });
  await threads().createIndex({ status: 1, lastMessageAt: -1 });
  await messages().createIndex({ threadId: 1, at: 1 });
}

export type SupportUser = { id: string; role: UserRole; name: string; email: string };

const isStaff = (user: SupportUser) => user.role === "admin";

function toThread(doc: ThreadDoc, viewer: SupportUser): SupportThread {
  return {
    id: doc._id.toHexString(),
    userId: doc.userId,
    userName: doc.userName,
    userEmail: doc.userEmail,
    userRole: doc.userRole,
    subject: doc.subject,
    status: doc.status,
    lastMessage: doc.lastMessage,
    lastMessageAt: doc.lastMessageAt.toISOString(),
    unread: isStaff(viewer) ? doc.unreadForStaff : doc.unreadForUser,
    createdAt: doc.createdAt.toISOString(),
  };
}

function toMessage(doc: MessageDoc): SupportMessage {
  return {
    id: doc._id.toHexString(),
    threadId: doc.threadId,
    senderId: doc.senderId,
    from: doc.from,
    senderName: doc.senderName,
    body: doc.body,
    at: doc.at.toISOString(),
  };
}

function cleanBody(text: unknown): string {
  const body = typeof text === "string" ? text.trim() : "";
  if (!body) throw new HttpError(400, "EMPTY_MESSAGE", "Write a message first.");
  if (body.length > SUPPORT_MAX_LENGTH) {
    throw new HttpError(
      400,
      "MESSAGE_TOO_LONG",
      `Messages can be up to ${SUPPORT_MAX_LENGTH} characters.`,
    );
  }
  return body;
}

async function rateLimit(user: SupportUser) {
  if ((await incrementWithTtl(`support-rate:${user.id}`, 60)) > 15) {
    throw new HttpError(
      429,
      "TOO_MANY_MESSAGES",
      "You're sending messages too fast. Wait a moment.",
    );
  }
}

/** The thread, if this person may see it: its owner, or staff. */
async function findThread(viewer: SupportUser, id: string): Promise<ThreadDoc> {
  if (!ObjectId.isValid(id)) throw HttpError.notFound("Conversation not found.");
  const doc = await threads().findOne({ _id: new ObjectId(id) });
  if (!doc || (!isStaff(viewer) && doc.userId !== viewer.id))
    throw HttpError.notFound("Conversation not found.");
  return doc;
}

function push(thread: ThreadDoc, message: SupportMessage) {
  const payload = { threadId: thread._id.toHexString(), message };
  emitToUser(thread.userId, SOCKET_EVENTS.SUPPORT_MESSAGE, payload);
  emitToAdmins(SOCKET_EVENTS.SUPPORT_MESSAGE, payload);
}

export async function listThreads(
  viewer: SupportUser,
  status?: "open" | "closed",
): Promise<SupportThread[]> {
  const filter = {
    ...(isStaff(viewer) ? {} : { userId: viewer.id }),
    ...(status ? { status } : {}),
  };
  const docs = await threads().find(filter).sort({ lastMessageAt: -1 }).limit(200).toArray();
  return docs.map((doc) => toThread(doc, viewer));
}

export async function openThread(
  viewer: SupportUser,
  subjectText: unknown,
  text: unknown,
): Promise<SupportThread> {
  const subject = typeof subjectText === "string" ? subjectText.trim().slice(0, 120) : "";
  if (!subject) throw new HttpError(400, "NO_SUBJECT", "Add a short subject.");
  const body = cleanBody(text);
  await rateLimit(viewer);

  const now = new Date();
  const thread: ThreadDoc = {
    _id: new ObjectId(),
    userId: viewer.id,
    userName: viewer.name,
    userEmail: viewer.email,
    userRole: viewer.role,
    subject,
    status: "open",
    lastMessage: body.slice(0, 200),
    lastMessageAt: now,
    unreadForStaff: 1,
    unreadForUser: 0,
    createdAt: now,
  };
  const message: MessageDoc = {
    _id: new ObjectId(),
    threadId: thread._id.toHexString(),
    senderId: viewer.id,
    from: "user",
    senderName: viewer.name,
    body,
    at: now,
  };
  await threads().insertOne(thread);
  await messages().insertOne(message);
  push(thread, toMessage(message));
  return toThread(thread, viewer);
}

/** The conversation, oldest first. Reading it marks it read for that side. */
export async function threadMessages(viewer: SupportUser, id: string): Promise<SupportMessage[]> {
  const thread = await findThread(viewer, id);
  await threads().updateOne(
    { _id: thread._id },
    { $set: isStaff(viewer) ? { unreadForStaff: 0 } : { unreadForUser: 0 } },
  );
  // Staff read it: every admin's Support badge goes down.
  if (isStaff(viewer) && thread.unreadForStaff > 0) nudgeAdmins();
  const docs = await messages().find({ threadId: id }).sort({ at: 1 }).limit(500).toArray();
  return docs.map(toMessage);
}

export async function reply(
  viewer: SupportUser,
  id: string,
  text: unknown,
): Promise<SupportMessage> {
  const thread = await findThread(viewer, id);
  const body = cleanBody(text);
  await rateLimit(viewer);

  const staff = isStaff(viewer);
  const message: MessageDoc = {
    _id: new ObjectId(),
    threadId: id,
    senderId: viewer.id,
    from: staff ? "staff" : "user",
    senderName: staff ? `${viewer.name.split(" ")[0]} (Parcelo)` : viewer.name,
    body,
    at: new Date(),
  };
  await messages().insertOne(message);
  await threads().updateOne(
    { _id: thread._id },
    {
      // A user writing again reopens a closed conversation.
      $set: {
        lastMessage: body.slice(0, 200),
        lastMessageAt: message.at,
        ...(staff ? {} : { status: "open" }),
      },
      $inc: staff ? { unreadForUser: 1 } : { unreadForStaff: 1 },
    },
  );
  const shown = toMessage(message);
  push(thread, shown);
  return shown;
}

export async function setThreadStatus(
  viewer: SupportUser,
  id: string,
  status: "open" | "closed",
): Promise<void> {
  const thread = await findThread(viewer, id);
  await threads().updateOne({ _id: thread._id }, { $set: { status } });
  emitToAdmins(SOCKET_EVENTS.ADMIN_SYNC);
}

/** Unread conversations, for the admin badge. */
export async function unreadForStaff(): Promise<number> {
  return threads().countDocuments({ unreadForStaff: { $gt: 0 } });
}
