import { z } from "zod";
import { PARCEL_STATUSES, type ParcelStatus } from "@parcelo/shared";
import type { Prisma } from "../../../generated/pg/client";
import { HttpError } from "../../lib/http-error";
import { isUniqueViolation, prisma } from "../../lib/prisma";
import { afterStatusChange, kickDispatch, updateParcelStatus } from "../dispatch";
import { createParcel, createParcelSchema, statusError } from "../parcels";
import { recordParcelEvent } from "../tracking";
import type { PartnerCaller } from "./require-api-key";
import {
  SANDBOX_RIDER_ID,
  viewPartnerParcel,
  viewPartnerParcels,
  type PartnerParcel,
} from "./view";
import { notifyPartner } from "./webhooks";

/** The booking form's fields, plus the partner's own order number. */
export const partnerParcelSchema = createParcelSchema.extend({
  externalRef: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .regex(/^[\w.:#/-]+$/, "Use letters, digits and - _ . : # / only.")
    .optional(),
});

const TRACKING_CODE = /^PCL-[A-Z0-9]{6}$/;

/**
 * The parcels these credentials may see: the account's own, and only those
 * of the same mode. Test credentials see only sandbox parcels, live ones
 * only real parcels.
 */
const own = (caller: PartnerCaller): Prisma.ParcelWhereInput => ({
  customerId: caller.userId,
  isTest: caller.mode === "TEST",
});

/**
 * Books a parcel for the partner's account. With an externalRef the same
 * order is booked once per mode: a repeat (a retry after a timeout, say)
 * answers with the parcel already booked and `created: false`, and books
 * nothing.
 */
export async function bookOnce(
  caller: PartnerCaller,
  body: unknown,
): Promise<{ parcel: PartnerParcel; created: boolean }> {
  const parsed = partnerParcelSchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new HttpError(
      400,
      "INVALID_PARCEL",
      issue ? `${issue.path.join(".")}: ${issue.message}` : "Check the request body.",
    );
  }
  const { externalRef, ...input } = parsed.data;
  const ref = externalRef ?? null;
  const isTest = caller.mode === "TEST";

  const existing = async () =>
    ref
      ? prisma.parcel.findUnique({
          where: {
            customerId_isTest_externalRef: { customerId: caller.userId, isTest, externalRef: ref },
          },
        })
      : null;

  const before = await existing();
  if (before) return { parcel: await viewPartnerParcel(before), created: false };

  try {
    const parcel = await createParcel(caller.userId, input, undefined, prisma, {
      apiKeyId: caller.keyId,
      externalRef: ref,
      isTest,
    });
    const row = await prisma.parcel.findUniqueOrThrow({ where: { id: parcel.id } });
    return { parcel: await viewPartnerParcel(row), created: true };
  } catch (error) {
    // The same order sent twice at once: the second loses the race.
    const raced = isUniqueViolation(error, "external_ref") ? await existing() : null;
    if (raced) return { parcel: await viewPartnerParcel(raced), created: false };
    throw error;
  }
}

/** A parcel of these credentials, by tracking code (PCL-…) or by the partner's order number. */
export async function findOwn(caller: PartnerCaller, ref: string) {
  const code = ref.trim().toUpperCase();
  const row = await prisma.parcel.findFirst({
    where: TRACKING_CODE.test(code)
      ? { ...own(caller), trackingCode: code }
      : { ...own(caller), externalRef: ref.trim() },
  });
  if (!row) throw HttpError.notFound("No parcel with that tracking code or order number.");
  return row;
}

const reload = async (id: string) =>
  viewPartnerParcel(await prisma.parcel.findUniqueOrThrow({ where: { id } }));

export async function getOwn(caller: PartnerCaller, ref: string): Promise<PartnerParcel> {
  return viewPartnerParcel(await findOwn(caller, ref));
}

export async function listOwn(
  caller: PartnerCaller,
  query: { status?: unknown; limit?: unknown },
): Promise<PartnerParcel[]> {
  const status =
    typeof query.status === "string" && PARCEL_STATUSES.includes(query.status as ParcelStatus)
      ? (query.status as ParcelStatus)
      : undefined;
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const rows = await prisma.parcel.findMany({
    where: { ...own(caller), ...(status && { status }) },
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return viewPartnerParcels(rows);
}

/** Cancels a parcel of the partner's account, until the rider collects it. */
export async function cancelOwn(
  caller: PartnerCaller,
  ref: string,
  reason: unknown,
): Promise<PartnerParcel> {
  const row = await findOwn(caller, ref);
  const note = typeof reason === "string" ? reason.trim().slice(0, 200) || undefined : undefined;
  const actor = { role: "customer" as const, id: caller.userId };
  const result = await updateParcelStatus(row.id, "CANCELLED", actor, { reason: note });
  if (!result.ok) throw statusError(result);
  await afterStatusChange({ parcelId: row.id, from: result.from, to: "CANCELLED", actor, note });
  kickDispatch(); // a freed rider can take the next job
  return reload(row.id);
}

/* ------------------------------------------------------------------ */
/* Sandbox: move a test parcel along, as a rider would                  */
/* ------------------------------------------------------------------ */

const PATH = ["PENDING", "ASSIGNED", "PICKED_UP", "IN_TRANSIT", "DELIVERED"] as const;
type Step = (typeof PATH)[number];

const STAMP = {
  ASSIGNED: "assignedAt",
  PICKED_UP: "pickedUpAt",
  IN_TRANSIT: "inTransitAt",
  DELIVERED: "deliveredAt",
} as const;

/**
 * TEST credentials only: moves a sandbox parcel forward, as if a rider had
 * accepted, collected and delivered it, so a partner can test its webhook
 * handling. One step at a time, or straight to `status`, passing through
 * each step between (each sends its own webhook, in order). A sandbox
 * "Test Rider" takes the job; no real rider is involved.
 */
export async function simulate(
  caller: PartnerCaller,
  ref: string,
  target: unknown,
): Promise<PartnerParcel> {
  if (caller.mode !== "TEST") {
    throw new HttpError(
      403,
      "TEST_MODE_ONLY",
      "Simulating is for test credentials (pc_test_…). Live parcels move only when a real rider does.",
    );
  }
  const row = await findOwn(caller, ref);
  const at = PATH.indexOf(row.status as Step);
  if (at < 0 || at === PATH.length - 1) {
    throw new HttpError(
      409,
      "CONFLICT",
      `This parcel is ${row.status.toLowerCase()}: there's no next step.`,
    );
  }
  let end = at + 1;
  if (target !== undefined) {
    end = PATH.indexOf(target as Step);
    if (end <= at) {
      throw new HttpError(
        400,
        "INVALID_STATUS",
        `status must be a later step than ${row.status}: one of ${PATH.slice(at + 1).join(", ")}.`,
      );
    }
  }

  await prisma.rider.upsert({
    where: { id: SANDBOX_RIDER_ID },
    create: { id: SANDBOX_RIDER_ID, state: "OFFLINE" },
    update: {},
  });

  for (let i = at + 1; i <= end; i++) {
    const from = PATH[i - 1]!;
    const to = PATH[i] as Exclude<Step, "PENDING">;
    const moved = await prisma.parcel.updateMany({
      where: { id: row.id, status: from, isTest: true },
      data: {
        status: to,
        [STAMP[to]]: new Date(),
        ...(to === "ASSIGNED" && { riderId: SANDBOX_RIDER_ID }),
      },
    });
    if (moved.count === 0) {
      throw new HttpError(409, "CONFLICT", "The parcel changed meanwhile. Fetch it and try again.");
    }
    await recordParcelEvent({
      parcelId: row.id,
      kind: "STATUS",
      from,
      to,
      changedBy: { type: "SYSTEM", id: null },
      note: "Sandbox: simulated through the partner API",
    });
    await notifyPartner(row.id, from);
  }
  return reload(row.id);
}
