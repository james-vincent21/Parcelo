import { ObjectId } from "mongodb";
import {
  CHAT_MAX_LENGTH,
  PARCEL_ERROR,
  SOCKET_EVENTS,
  isActive,
  type ChatMessage,
  type ParcelStatus,
  type UserRole,
} from "@parcelo/shared";
import { HttpError } from "../../lib/http-error";
import { db } from "../../lib/mongo";
import { prisma } from "../../lib/prisma";
import { incrementWithTtl } from "../../lib/redis";
import { emitToParcel, emitToUser } from "../realtime";

/**
 * Chat between a parcel's customer and its rider (staff can join), stored
 * in MongoDB and pushed live over Socket.IO. Open while the rider has the
 * job; readable afterwards.
 */
type MessageDoc = Omit<ChatMessage, "id" | "at"> & { _id: ObjectId; at: Date };

const messages = () => db.collection<MessageDoc>("chat_messages");

/** When each person last read each parcel's chat: `${userId}:${parcelId}`. */
type ReadDoc = { _id: string; userId: string; parcelId: string; readAt: Date };
const reads = () => db.collection<ReadDoc>("chat_reads");

export async function ensureChatIndexes(): Promise<void> {
  await messages().createIndex({ parcelId: 1, at: 1 });
  await reads().createIndex({ userId: 1 });
}

export type ChatUser = { id: string; role: UserRole; name: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The parcel, if this person is in its conversation. */
async function conversation(user: ChatUser, parcelId: string) {
  if (!UUID.test(parcelId)) throw HttpError.notFound("Parcel not found.");
  const parcel = await prisma.parcel.findUnique({
    where: { id: parcelId },
    select: { customerId: true, riderId: true, status: true },
  });
  const allowed =
    parcel &&
    (user.role === "admin" || parcel.customerId === user.id || parcel.riderId === user.id);
  if (!allowed) throw HttpError.notFound("Parcel not found.");
  return parcel;
}

function toMessage(doc: MessageDoc): ChatMessage {
  return {
    id: doc._id.toHexString(),
    parcelId: doc.parcelId,
    senderId: doc.senderId,
    senderRole: doc.senderRole,
    senderName: doc.senderName,
    body: doc.body,
    at: doc.at.toISOString(),
  };
}

/** The messages, oldest first. Opening the chat counts as reading it. */
export async function listMessages(user: ChatUser, parcelId: string): Promise<ChatMessage[]> {
  await conversation(user, parcelId);
  const [docs] = await Promise.all([
    messages().find({ parcelId }).sort({ at: 1 }).limit(500).toArray(),
    saveRead(user.id, parcelId),
  ]);
  return docs.map(toMessage);
}

function saveRead(userId: string, parcelId: string) {
  return reads().updateOne(
    { _id: `${userId}:${parcelId}` },
    { $set: { userId, parcelId, readAt: new Date() } },
    { upsert: true },
  );
}

/** "I've seen everything up to now" (the chat was open when a message came). */
export async function markChatRead(user: ChatUser, parcelId: string): Promise<void> {
  await conversation(user, parcelId);
  await saveRead(user.id, parcelId);
}

/**
 * Messages from the other person this one hasn't read, per parcel, for the
 * parcels they're on (customer or rider) that moved in the last week.
 * Only parcels with something unread are listed.
 */
export async function unreadChats(user: ChatUser): Promise<Record<string, number>> {
  const parcels = await prisma.parcel.findMany({
    where: {
      AND: [{ OR: [{ customerId: user.id }, { riderId: user.id }] }, { riderId: { not: null } }],
      updatedAt: { gte: new Date(Date.now() - 7 * 24 * 3600_000) },
    },
    orderBy: { updatedAt: "desc" },
    take: 100,
    select: { id: true },
  });
  if (parcels.length === 0) return {};
  const ids = parcels.map((parcel) => parcel.id);
  const readAt = new Map(
    (
      await reads()
        .find({ _id: { $in: ids.map((id) => `${user.id}:${id}`) } })
        .toArray()
    ).map((doc) => [doc.parcelId, doc.readAt]),
  );
  const rows = await messages()
    .aggregate<{ _id: string; count: number }>([
      {
        $match: {
          senderId: { $ne: user.id },
          $or: ids.map((id) => ({ parcelId: id, at: { $gt: readAt.get(id) ?? new Date(0) } })),
        },
      },
      { $group: { _id: "$parcelId", count: { $sum: 1 } } },
    ])
    .toArray();
  return Object.fromEntries(rows.map((row) => [row._id, row.count]));
}

export async function sendMessage(
  user: ChatUser,
  parcelId: string,
  text: unknown,
): Promise<ChatMessage> {
  const body = typeof text === "string" ? text.trim() : "";
  if (!body) throw new HttpError(400, "EMPTY_MESSAGE", "Write a message first.");
  if (body.length > CHAT_MAX_LENGTH) {
    throw new HttpError(
      400,
      "MESSAGE_TOO_LONG",
      `Messages can be up to ${CHAT_MAX_LENGTH} characters.`,
    );
  }

  const parcel = await conversation(user, parcelId);
  if (!parcel.riderId || !isActive(parcel.status as ParcelStatus)) {
    throw new HttpError(
      409,
      PARCEL_ERROR.CHAT_CLOSED,
      parcel.riderId
        ? "This job has finished, so the chat is closed."
        : "Chat opens once a rider takes the job.",
    );
  }

  if ((await incrementWithTtl(`chat-rate:${user.id}`, 60)) > 30) {
    throw new HttpError(
      429,
      "TOO_MANY_MESSAGES",
      "You're sending messages too fast. Wait a moment.",
    );
  }

  const doc: MessageDoc = {
    _id: new ObjectId(),
    parcelId,
    senderId: user.id,
    senderRole: user.role === "rider" ? "rider" : user.role === "admin" ? "admin" : "customer",
    senderName: user.name,
    body,
    at: new Date(),
  };
  await messages().insertOne(doc);

  const message = toMessage(doc);
  // The parcel room (whoever has the chat open) and both people's own rooms
  // (so a closed chat still gets the badge). Clients drop duplicates by id.
  emitToParcel(parcelId, SOCKET_EVENTS.CHAT_MESSAGE, message);
  emitToUser(parcel.customerId, SOCKET_EVENTS.CHAT_MESSAGE, message);
  emitToUser(parcel.riderId, SOCKET_EVENTS.CHAT_MESSAGE, message);
  return message;
}
