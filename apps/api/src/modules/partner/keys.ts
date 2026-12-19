import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { AdminApiKey, ApiMode, CreatedApiKey } from "@parcelo/shared";
import type { ApiKey } from "../../../generated/pg/client";
import { HttpError } from "../../lib/http-error";
import { prisma, type Db } from "../../lib/prisma";
import { findUserByEmail, findUsers } from "../users";

/**
 * Partner API credentials: a Client ID and a Client Secret, the way most
 * courier and payment APIs hand out access. Nobody has API access by
 * default: staff make credentials for an existing customer account (Admin
 * panel -> API), and parcels booked with them belong to that account.
 *
 * - Client ID: pc_live_… or pc_test_…, public. Stored as it is.
 * - Client Secret: pcs_live_… or pcs_test_…, shown once when made. Only its
 *   SHA-256 hash is stored, so a leaked database can't be used to call the API.
 * - LIVE credentials book real deliveries. TEST (sandbox) ones book parcels
 *   that never reach a rider, for building and testing.
 *
 * Revoking credentials stops them at once.
 */
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
const tag = (mode: ApiMode) => (mode === "LIVE" ? "live" : "test");

/** `length` random letters and digits, evenly spread (no modulo bias). */
function randomToken(length: number): string {
  let out = "";
  while (out.length < length) {
    for (const byte of randomBytes(length)) {
      // 248 = 4 x 62: bytes above it would favour the first letters.
      if (byte < 248 && out.length < length) out += ALPHABET[byte % ALPHABET.length];
    }
  }
  return out;
}

const sha256 = (value: string) => createHash("sha256").update(value).digest();

/** https only, so webhooks (with order details) never travel in the clear. */
export function checkWebhookUrl(value: unknown, allowHttp = false): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || value.length > 500) throw badWebhook();
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw badWebhook();
  }
  const local = ["localhost", "127.0.0.1"].includes(url.hostname);
  if (url.protocol !== "https:" && !(allowHttp && local && url.protocol === "http:")) {
    throw badWebhook();
  }
  return url.toString();
}

const badWebhook = () =>
  new HttpError(400, "INVALID_WEBHOOK_URL", "The webhook URL must be a full https:// address.");

async function toView(rows: ApiKey[], db: Db): Promise<AdminApiKey[]> {
  const [owners, counts] = await Promise.all([
    findUsers(rows.map((row) => row.userId)),
    db.parcel.groupBy({
      by: ["apiKeyId"],
      where: { apiKeyId: { in: rows.map((row) => row.id) } },
      _count: { _all: true },
    }),
  ]);
  const parcels = new Map(counts.map((count) => [count.apiKeyId, count._count._all]));
  return rows.map((row) => {
    const owner = owners.get(row.userId);
    return {
      id: row.id,
      name: row.name,
      mode: row.mode,
      clientId: row.clientId,
      secretLast4: row.secretLast4,
      owner: owner ? { id: owner.id, name: owner.name, email: owner.email } : null,
      webhookUrl: row.webhookUrl,
      parcels: parcels.get(row.id) ?? 0,
      createdAt: row.createdAt.toISOString(),
      lastUsedAt: row.lastUsedAt?.toISOString() ?? null,
      revokedAt: row.revokedAt?.toISOString() ?? null,
    };
  });
}

/** All credentials, working ones first, newest first. */
export async function listApiKeys(db: Db = prisma): Promise<AdminApiKey[]> {
  const rows = await db.apiKey.findMany({ orderBy: { createdAt: "desc" } });
  rows.sort((a, b) => Number(a.revokedAt !== null) - Number(b.revokedAt !== null));
  return toView(rows, db);
}

/**
 * Gives a customer account API access. Riders and staff can't hold
 * credentials: bookings must belong to a customer.
 */
export async function createApiKey(
  input: { email: string; name: string; mode: ApiMode; webhookUrl: string | null },
  adminId: string,
  db: Db = prisma,
): Promise<CreatedApiKey> {
  const owner = await findUserByEmail(input.email);
  if (!owner) {
    throw new HttpError(
      404,
      "USER_NOT_FOUND",
      "No account with that email. Ask them to sign up as a customer first.",
    );
  }
  if (owner.role !== "customer") {
    throw new HttpError(
      422,
      "NOT_A_CUSTOMER",
      "API access is for customer accounts: parcels are booked in their name.",
    );
  }
  const clientId = `pc_${tag(input.mode)}_${randomToken(20)}`;
  const clientSecret = `pcs_${tag(input.mode)}_${randomToken(40)}`;
  const webhookSecret = `whsec_${randomToken(32)}`;
  const row = await db.apiKey.create({
    data: {
      userId: owner.id,
      name: input.name,
      mode: input.mode,
      clientId,
      secretHash: sha256(clientSecret).toString("hex"),
      secretLast4: clientSecret.slice(-4),
      webhookUrl: input.webhookUrl,
      webhookSecret,
      createdBy: adminId,
    },
  });
  const [view] = await toView([row], db);
  return { ...view!, clientSecret, webhookSecret };
}

export async function setApiKeyWebhook(
  id: string,
  webhookUrl: string | null,
  db: Db = prisma,
): Promise<AdminApiKey> {
  const row = await db.apiKey.update({ where: { id }, data: { webhookUrl } }).catch(() => null);
  if (!row) throw HttpError.notFound("API credentials not found.");
  return (await toView([row], db))[0]!;
}

/** Takes access away. Revoking revoked credentials changes nothing. */
export async function revokeApiKey(id: string, db: Db = prisma): Promise<AdminApiKey> {
  await db.apiKey.updateMany({ where: { id, revokedAt: null }, data: { revokedAt: new Date() } });
  const row = await db.apiKey.findUnique({ where: { id } });
  if (!row) throw HttpError.notFound("API credentials not found.");
  return (await toView([row], db))[0]!;
}

/**
 * The working credentials for this Client ID and secret, or null (unknown,
 * wrong secret, or revoked). The secret is compared in constant time.
 */
export async function findActiveKey(
  clientId: string,
  clientSecret: string,
  db: Db = prisma,
): Promise<ApiKey | null> {
  if (!/^pc_(live|test)_[A-Za-z0-9]{20}$/.test(clientId) || clientSecret.length > 100) return null;
  const row = await db.apiKey.findUnique({ where: { clientId } });
  if (!row || row.revokedAt) return null;
  const given = sha256(clientSecret);
  const stored = Buffer.from(row.secretHash, "hex");
  return stored.length === given.length && timingSafeEqual(stored, given) ? row : null;
}
