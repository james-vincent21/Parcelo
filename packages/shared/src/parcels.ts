/**
 * A parcel's status only moves forward, along one path:
 *
 *   PENDING -> ASSIGNED -> PICKED_UP -> IN_TRANSIT -> DELIVERED
 *      |          |
 *   CANCELLED  CANCELLED
 */
export const PARCEL_STATUSES = [
  "PENDING",
  "ASSIGNED",
  "PICKED_UP",
  "IN_TRANSIT",
  "DELIVERED",
  "CANCELLED",
] as const;
export type ParcelStatus = (typeof PARCEL_STATUSES)[number];

/** Every move the status may make. Postgres enforces the same rule. */
export const PARCEL_TRANSITIONS: Record<ParcelStatus, readonly ParcelStatus[]> = {
  PENDING: ["ASSIGNED", "CANCELLED"],
  ASSIGNED: ["PICKED_UP", "CANCELLED"],
  PICKED_UP: ["IN_TRANSIT"],
  IN_TRANSIT: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

/** Statuses while a rider has the job. */
export const ACTIVE_STATUSES: readonly ParcelStatus[] = ["ASSIGNED", "PICKED_UP", "IN_TRANSIT"];

export function isActive(status: ParcelStatus): boolean {
  return ACTIVE_STATUSES.includes(status);
}

/** The step a rider takes next on a job, or null when there is none. */
export function riderNextStatus(
  status: ParcelStatus,
): "PICKED_UP" | "IN_TRANSIT" | "DELIVERED" | null {
  if (status === "ASSIGNED") return "PICKED_UP";
  if (status === "PICKED_UP") return "IN_TRANSIT";
  if (status === "IN_TRANSIT") return "DELIVERED";
  return null;
}

/** A customer can cancel until the rider has collected the parcel. */
export function isCancellable(status: ParcelStatus): boolean {
  return status === "PENDING" || status === "ASSIGNED";
}

export const STATUS_LABEL: Record<ParcelStatus, string> = {
  PENDING: "Finding a rider",
  ASSIGNED: "Rider on the way to collect",
  PICKED_UP: "Collected",
  IN_TRANSIT: "On the way",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export const PARCEL_TYPES = ["DOCUMENT", "SMALL", "MEDIUM", "FRAGILE"] as const;
export type ParcelType = (typeof PARCEL_TYPES)[number];

export const PARCEL_TYPE_LABEL: Record<ParcelType, string> = {
  DOCUMENT: "Document",
  SMALL: "Small parcel",
  MEDIUM: "Medium parcel",
  FRAGILE: "Fragile",
};

export const PARCEL_LIMITS = {
  /** Heaviest parcel a rider carries, in grams. */
  maxWeightGrams: 25_000,
  /** Same-day is for one city: longer trips are refused. */
  maxDistanceKm: 50,
  /** Cash on delivery: the most a rider will collect, in pence. */
  maxCodPence: 50_000,
} as const;

export const MILE_KM = 1.609344;

/**
 * What a delivery costs, set by staff in the admin panel. Money is always
 * whole pence. With `free` on, every delivery costs nothing (launch offer).
 */
export type PricingSettings = {
  free: boolean;
  /** Price per parcel type, covering the first `includedMiles`. */
  basePence: Record<ParcelType, number>;
  includedMiles: number;
  /** Each mile after that. */
  perMilePence: number;
  updatedAt: string | null;
};

export const DEFAULT_PRICING: PricingSettings = {
  free: true,
  basePence: { DOCUMENT: 499, SMALL: 599, MEDIUM: 799, FRAGILE: 999 },
  includedMiles: 2,
  perMilePence: 120,
  updatedAt: null,
};

/** The delivery charge, in pence, for a parcel of this type and road distance. */
export function deliveryChargeFor(
  pricing: PricingSettings,
  parcelType: ParcelType,
  distanceKm: number,
): number {
  if (pricing.free) return 0;
  const miles = distanceKm / MILE_KM;
  const extraMiles = Math.max(0, Math.ceil(miles - pricing.includedMiles));
  return pricing.basePence[parcelType] + extraMiles * pricing.perMilePence;
}

/** POST /api/v1/parcels/quote */
export type ParcelQuote = { distanceKm: number; deliveryChargePence: number; free: boolean };

/** How long a rider has to accept a job offer (live GPS: they're watching the app). */
export const OFFER_SECONDS = 30;

/**
 * Riders waiting at a fixed spot may have the page closed: they get an email
 * and longer to open it and accept.
 */
export const OFFER_SECONDS_FIXED = 120;

/** How often the rider's browser sends its location while online. */
export const LOCATION_INTERVAL_SECONDS = 10;

/**
 * Live GPS: a reading this recent means the page is open and the rider is
 * watching (30 s offers). Older, up to LIVE_LAST_SEEN_MINUTES, the phone is
 * probably locked: the rider is still matched at their last point, but gets
 * an email and OFFER_SECONDS_FIXED to answer. Older than that, they aren't
 * matched until GPS comes back.
 */
export const LIVE_FRESH_SECONDS = 45;
export const LIVE_LAST_SEEN_MINUTES = 5;

/** OFFLINE: not working. AVAILABLE: online and free. BUSY: on a job. */
export type RiderState = "OFFLINE" | "AVAILABLE" | "BUSY";

export type ParcelStop = {
  name: string;
  phone: string;
  address: string;
  postcode: string;
  /** The postcode's centre, for the map. */
  lat: number;
  lng: number;
};

export type LatLng = { lat: number; lng: number };

/**
 * How far from a pickup riders are asked, set by staff. The search starts
 * small and widens while a parcel waits, but never past maxRadiusKm: a rider
 * on the other side of town never sees the job.
 */
export type DispatchArea = { maxRadiusKm: number; updatedAt: string | null };
export const DEFAULT_DISPATCH_AREA: DispatchArea = { maxRadiusKm: 5, updatedAt: null };
export const DISPATCH_AREA_LIMITS = { minKm: 1, maxKm: 15 } as const;

/** The rider on a parcel, as the customer sees them. */
export type ParcelRider = { name: string; phone: string | null; image: string | null };

/**
 * A parcel as the customer, rider or staff see it. `deliveryOtp` is only
 * sent to the customer (and staff): the rider must get it from the receiver.
 */
export type Parcel = {
  id: string;
  trackingCode: string;
  status: ParcelStatus;
  parcelType: ParcelType;
  weightGrams: number;
  note: string | null;
  pickup: ParcelStop;
  drop: ParcelStop;
  distanceKm: number;
  deliveryChargePence: number;
  codPence: number;
  deliveryOtp: string | null;
  rider: ParcelRider | null;
  createdAt: string;
  assignedAt: string | null;
  pickedUpAt: string | null;
  inTransitAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
};

/** GET /api/v1/track/:code, open to anyone with the code: no phones or addresses. */
export type PublicTracking = {
  trackingCode: string;
  status: ParcelStatus;
  pickupArea: string;
  dropArea: string;
  riderFirstName: string | null;
  createdAt: string;
  assignedAt: string | null;
  pickedUpAt: string | null;
  inTransitAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
};

/** A job offered to a rider, waiting for Accept or Decline. */
export type RiderOffer = {
  id: string;
  expiresAt: string;
  /** From the rider to the pickup. */
  distanceToPickupKm: number;
  /** Where the rider is, and the pickup's postcode centre, for the map. */
  riderAt: LatLng | null;
  pickupAt: LatLng;
  /** How far the search reached when this rider was asked. */
  radiusKm: number;
  parcel: {
    trackingCode: string;
    parcelType: ParcelType;
    weightGrams: number;
    pickupArea: string;
    dropArea: string;
    distanceKm: number;
    codPence: number;
  };
};

/** GET /api/v1/riders/me/live: what the rider dashboard shows right now. */
export type RiderLive = {
  state: RiderState;
  /** When the rider goes offline by themselves, if online. */
  onlineUntil: string | null;
  location: RiderPresence | null;
  offer: RiderOffer | null;
  job: Parcel | null;
};

/**
 * Where an online rider is. live: GPS from the open page. fixed: a postcode
 * the rider chose, valid until they go offline (works with the page closed).
 */
export type RiderPresence = {
  mode: "live" | "fixed";
  label: string | null;
  updatedAt: string;
  lat: number;
  lng: number;
};

/** POST /api/v1/riders/me/online */
export type GoOnlineInput =
  { mode: "fixed"; postcode: string; hours: number } | { mode: "live"; hours: number };

/** How long a rider can choose to stay online, in hours. */
export const ONLINE_HOURS = { min: 0.5, max: 12, default: 4 } as const;

/** Counts for profile pages. */
export type ParcelStats = {
  total: number;
  active: number;
  delivered: number;
  cancelled: number;
  /** Riders: cash collected and not yet handed to Parcelo, in pence. */
  codOwedPence: number;
};

export type ChatMessage = {
  id: string;
  parcelId: string;
  senderId: string;
  senderRole: "customer" | "rider" | "admin";
  senderName: string;
  body: string;
  at: string;
  /**
   * Set only on messages a partner app sent through the Partner API for its
   * account (senderRole "customer"): who wrote it on the partner's side, the
   * person receiving the parcel or the pickup side (a shop or kitchen).
   */
  partnerFrom?: PartnerChatFrom;
};

/** Who wrote a partner message: the receiver, or the pickup side. */
export type PartnerChatFrom = "customer" | "sender";

export const CHAT_MAX_LENGTH = 1000;

/** Socket.IO events. The server only pushes; changes go through the REST API. */
export const SOCKET_EVENTS = {
  /** Server -> rider: offer or job changed; fetch /riders/me/live again. */
  RIDER_SYNC: "rider:sync",
  /** Server -> customer, rider, staff: a parcel's status changed. */
  PARCEL_UPDATE: "parcel:update",
  /** Server -> parcel room: a new chat message. */
  CHAT_MESSAGE: "chat:message",
  /** Server -> staff: something on the admin board changed. */
  ADMIN_SYNC: "admin:sync",
  /** Server -> the user and staff: a new support message. */
  SUPPORT_MESSAGE: "support:message",
  /** Server -> the user: staff changed their account (banned, approved). */
  ACCOUNT_SYNC: "account:sync",
  /** Client -> server: follow one parcel's chat (ack: { ok }). */
  PARCEL_JOIN: "parcel:join",
  PARCEL_LEAVE: "parcel:leave",
} as const;

export type ParcelUpdateEvent = { parcelId: string; trackingCode: string; status: ParcelStatus };

/** GET /api/v1/admin/overview */
export type AdminOverview = {
  parcels: Record<ParcelStatus, number>;
  riders: { approved: number; pending: number; online: number; busy: number };
  /** Parcels waiting for a rider longer than the alert time. */
  waitingTooLong: number;
  codOwedPence: number;
  /** Support conversations with messages staff haven't read. */
  supportUnread: number;
  /** Delivery is free right now. */
  freeDelivery: boolean;
  /** Accounts and sign-in log entries: the panel badges what's new since staff last looked. */
  usersTotal: number;
  signInsTotal: number;
};

/** GET /api/v1/admin/riders */
export type AdminRider = {
  onlineUntil: string | null;
  location: RiderPresence | null;
  /** What they're doing now. */
  job: { trackingCode: string; status: ParcelStatus } | null;
  /** distanceKm: from the rider to the pickup. */
  offer: { trackingCode: string; expiresAt: string; distanceKm: number } | null;
  id: string;
  name: string;
  email: string;
  phone: string | null;
  image: string | null;
  status: "pending" | "approved" | "suspended";
  state: RiderState;
  delivered: number;
  codOwedPence: number;
  memberSince: string;
};

/** GET /api/v1/admin/parcels */
export type AdminParcel = Parcel & {
  customer: { id: string; name: string; email: string } | null;
  riderId: string | null;
  noRiderAlert: boolean;
};

export const PARCEL_ERROR = {
  POSTCODE_NOT_FOUND: "POSTCODE_NOT_FOUND",
  TOO_FAR: "TOO_FAR",
  /** Another rider took it, or the customer cancelled. */
  PARCEL_TAKEN: "PARCEL_TAKEN",
  OFFER_EXPIRED: "OFFER_EXPIRED",
  /** The rider is offline or already on a job. */
  RIDER_BUSY: "RIDER_BUSY",
  RIDER_NOT_APPROVED: "RIDER_NOT_APPROVED",
  PHONE_REQUIRED: "PHONE_REQUIRED",
  FINISH_JOB_FIRST: "FINISH_JOB_FIRST",
  /** Someone else changed the parcel first (e.g. cancel vs pick-up). */
  CONFLICT: "CONFLICT",
  INVALID_TRANSITION: "INVALID_TRANSITION",
  WRONG_OTP: "WRONG_OTP",
  OTP_LOCKED: "OTP_LOCKED",
  COD_NOT_COLLECTED: "COD_NOT_COLLECTED",
  CHAT_CLOSED: "CHAT_CLOSED",
} as const;
