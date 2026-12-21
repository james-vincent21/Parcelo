import { z } from "zod";
import { CHAT_MAX_LENGTH } from "@parcelo/shared";
import { HttpError } from "../../lib/http-error";
import { logger } from "../../lib/logger";
import {
  assertChatOpen,
  limitChatRate,
  messagesOf,
  onChatMessage,
  postChatMessage,
  type ChatParcel,
} from "../chat";
import { findOwn } from "./partner.service";
import type { PartnerCaller } from "./require-api-key";
import { SANDBOX_RIDER_ID, viewPartnerMessage, type PartnerChatMessage } from "./view";
import { notifyPartnerMessage } from "./webhooks";

/**
 * Chat for parcels a partner booked: its app lets the receiver ("customer")
 * and the pickup side ("sender", e.g. a kitchen) write to the rider, in the
 * parcel's normal conversation, so the rider sees them live in the rider
 * app. Rider and staff replies reach the partner as webhooks.
 */

const messageSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Write a message.")
    .max(CHAT_MAX_LENGTH, `Messages can be up to ${CHAT_MAX_LENGTH} characters.`),
  from: z.enum(["customer", "sender"], { message: 'Use "customer" or "sender".' }),
  name: z.string().trim().min(1, "Give the name the rider sees.").max(60),
});

/** The parcel's messages, oldest first; with `after` (a message id) only newer ones. */
export async function listOwnMessages(
  caller: PartnerCaller,
  ref: string,
  after: unknown,
): Promise<PartnerChatMessage[]> {
  const row = await findOwn(caller, ref);
  const cursor = typeof after === "string" && after !== "" ? after : undefined;
  return (await messagesOf(row.id, cursor)).map((message) => viewPartnerMessage(message, row));
}

/**
 * Writes to the rider as the partner's customer or pickup side. Only while
 * a rider has the job (409 CHAT_CLOSED otherwise), 30 a minute per parcel.
 */
export async function postOwnMessage(
  caller: PartnerCaller,
  ref: string,
  input: unknown,
): Promise<PartnerChatMessage> {
  const parsed = messageSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new HttpError(
      400,
      "INVALID_MESSAGE",
      issue ? `${issue.path.join(".") || "body"}: ${issue.message}` : "Check the request body.",
    );
  }
  const { body, from, name } = parsed.data;

  const row = await findOwn(caller, ref);
  assertChatOpen(row);
  await limitChatRate(`parcel:${row.id}`);

  // Written as the account (the parcel's customer), labelled with who on the
  // partner's side wrote it.
  const message = await postChatMessage(
    row,
    { senderId: row.customerId, senderRole: "customer", senderName: name, partnerFrom: from },
    body,
  );
  if (row.isTest && row.riderId === SANDBOX_RIDER_ID) sandboxReply(row);
  return viewPartnerMessage(message, row);
}

/** How long the sandbox rider "takes" to answer. */
export const SANDBOX_REPLY_MS = 1_000;

/**
 * Sandbox: the pretend rider answers each message, so a partner can test
 * the whole round trip (its reply arrives as a parcel.message_created
 * webhook). Never on live parcels.
 */
function sandboxReply(parcel: ChatParcel) {
  setTimeout(() => {
    postChatMessage(
      parcel,
      { senderId: SANDBOX_RIDER_ID, senderRole: "rider", senderName: "Test Rider" },
      "Got it, thanks! (Automatic reply from the sandbox rider.)",
    ).catch((error: unknown) =>
      logger.error({ err: error, parcelId: parcel.id }, "Sandbox chat reply failed"),
    );
  }, SANDBOX_REPLY_MS).unref();
}

/** Sends rider and staff messages on partner parcels to the partner as webhooks. */
function forward(message: Parameters<typeof notifyPartnerMessage>[0]) {
  notifyPartnerMessage(message).catch((error: unknown) =>
    logger.error({ err: error, messageId: message.id }, "Partner chat webhook failed"),
  );
}

/** Wires chat to partner webhooks. Safe to call more than once. */
export function startPartnerChatWebhooks(): void {
  onChatMessage(forward);
}
