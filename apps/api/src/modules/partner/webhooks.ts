import { createHmac, randomUUID } from "node:crypto";
import type { ChatMessage, ParcelStatus } from "@parcelo/shared";
import { logger } from "../../lib/logger";
import { prisma } from "../../lib/prisma";
import { viewPartnerMessage, viewPartnerParcel, type PartnerEvent } from "./view";

/**
 * Tells a partner's server about one of its parcels: a status change (rider
 * assigned, collected, on the way, delivered, cancelled) or a chat message
 * from the rider or Parcelo staff. A signed JSON POST to the webhook URL of
 * the credentials that booked the parcel (so test and live stay apart).
 *
 * Signature: header `Parcelo-Signature: t=<unix seconds>,v1=<hex>`, where hex
 * is HMAC-SHA256(webhook secret, `${t}.${raw body}`). The partner checks it
 * and that t is recent, so nobody else can fake an update.
 *
 * A failed delivery (no answer, or not 2xx) is tried again after 10 s, 1 min
 * and 5 min. Retries live in this process: a restart drops them, so partners
 * should also read GET /parcels/:code when they need to be sure.
 */
const RETRY_DELAYS_MS = [10_000, 60_000, 300_000];
const TIMEOUT_MS = 8_000;

export function signPayload(secret: string, body: string, timestamp: number): string {
  const hex = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
  return `t=${timestamp},v1=${hex}`;
}

/** The parcel and the credentials that booked it, if they want webhooks. */
async function target(parcelId: string) {
  const row = await prisma.parcel.findUnique({
    where: { id: parcelId },
    include: { apiKey: true },
  });
  const key = row?.apiKey;
  if (!row || !key?.webhookUrl || key.revokedAt) return null;
  return { row, url: key.webhookUrl, secret: key.webhookSecret };
}

/** Called after every committed status change; does nothing for parcels booked on the site. */
export async function notifyPartner(
  parcelId: string,
  previousStatus: ParcelStatus | null,
): Promise<void> {
  const to = await target(parcelId);
  if (!to) return;
  const event: PartnerEvent = {
    id: `evt_${randomUUID()}`,
    type: "parcel.status_changed",
    createdAt: new Date().toISOString(),
    data: { previousStatus, parcel: await viewPartnerParcel(to.row) },
  };
  // Waits for the first try only (retries run later), so steps arrive in order.
  await deliver(to.url, to.secret, event, 0);
}

/**
 * Called after every chat message. Only messages the partner didn't write
 * itself (the rider's and staff's) are sent: its own it already has.
 */
export async function notifyPartnerMessage(message: ChatMessage): Promise<void> {
  if (message.senderRole === "customer") return;
  const to = await target(message.parcelId);
  if (!to) return;
  const event: PartnerEvent = {
    id: `evt_${randomUUID()}`,
    type: "parcel.message_created",
    createdAt: new Date().toISOString(),
    data: {
      message: viewPartnerMessage(message, to.row),
      parcel: await viewPartnerParcel(to.row),
    },
  };
  await deliver(to.url, to.secret, event, 0);
}

async function deliver(
  url: string,
  secret: string,
  event: PartnerEvent,
  attempt: number,
): Promise<void> {
  const body = JSON.stringify(event);
  let problem: string | null = null;
  try {
    const response = await fetch(url, {
      method: "POST",
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        "content-type": "application/json",
        "user-agent": "Parcelo-Webhooks/1.0",
        "parcelo-event-id": event.id,
        "parcelo-signature": signPayload(secret, body, Math.floor(Date.now() / 1000)),
      },
      body,
    });
    if (!response.ok) problem = `answered ${response.status}`;
  } catch (error) {
    problem = (error as Error).message;
  }
  if (!problem) return;

  const delay = RETRY_DELAYS_MS[attempt];
  const log = { eventId: event.id, trackingCode: event.data.parcel.trackingCode, attempt, problem };
  if (delay === undefined) {
    logger.error(log, "Partner webhook failed; giving up");
    return;
  }
  logger.warn(log, "Partner webhook failed; will retry");
  setTimeout(() => void deliver(url, secret, event, attempt + 1), delay).unref();
}
