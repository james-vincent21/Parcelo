import type { RiderStatus, UserRole } from "./roles";

/** A support conversation between one customer or rider and Parcelo staff. */
export type SupportThread = {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userRole: UserRole;
  subject: string;
  status: "open" | "closed";
  lastMessage: string;
  lastMessageAt: string;
  /** Messages the viewer hasn't seen yet (staff see the user's, the user sees staff's). */
  unread: number;
  createdAt: string;
};

export type SupportMessage = {
  id: string;
  threadId: string;
  senderId: string;
  /** "staff" for Parcelo, otherwise the user's own messages. */
  from: "user" | "staff";
  senderName: string;
  body: string;
  at: string;
};

export const SUPPORT_MAX_LENGTH = 2000;

/** A sign-in or sign-out, for the admin activity log. */
export type AuthEvent = {
  id: string;
  type: "LOGIN" | "LOGOUT" | "LOGIN_BLOCKED";
  userId: string;
  name: string | null;
  email: string | null;
  role: UserRole | null;
  ip: string | null;
  userAgent: string | null;
  at: string;
};

/** GET /api/v1/admin/users */
export type AdminUser = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  image: string | null;
  role: UserRole;
  riderStatus: RiderStatus | null;
  emailVerified: boolean;
  banned: boolean;
  banReason: string | null;
  lastLoginAt: string | null;
  memberSince: string;
};

/** LIVE books real deliveries; TEST (sandbox) parcels never reach a rider. */
export type ApiMode = "LIVE" | "TEST";

/**
 * GET /api/v1/admin/api-keys: partner API credentials, a Client ID + Client
 * Secret pair. Only staff make them, for an existing customer account;
 * parcels booked with them belong to it.
 */
export type AdminApiKey = {
  id: string;
  /** Who it's for, e.g. "Foodli". */
  name: string;
  mode: ApiMode;
  /** Public, shown any time: pc_live_… or pc_test_…. */
  clientId: string;
  /** The secret's last 4 characters, to tell secrets apart. */
  secretLast4: string;
  owner: { id: string; name: string; email: string } | null;
  webhookUrl: string | null;
  parcels: number;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
};

/** POST /api/v1/admin/api-keys: the Client Secret and webhook secret, shown this once. */
export type CreatedApiKey = AdminApiKey & { clientSecret: string; webhookSecret: string };

/** GET /api/v1/admin/team: one Parcelo staff account. */
export type AdminTeamMember = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  lastLoginAt: string | null;
  /** Set by the server's ADMIN_EMAILS: can't be removed from the panel. */
  fromConfig: boolean;
  /** The admin looking at the list. */
  you: boolean;
};

/** An invitation to join staff, for an email with no account yet. */
export type AdminInvite = {
  email: string;
  invitedBy: string | null;
  createdAt: string;
  expiresAt: string;
};

export type AdminTeam = { admins: AdminTeamMember[]; invites: AdminInvite[] };

/**
 * POST /api/v1/admin/team { email }: an existing account is made staff at
 * once ("promoted"); an email with no account gets an invitation ("invited").
 * Either way the person is emailed.
 */
export type AddAdminResult = { result: "promoted" | "invited"; email: string };
