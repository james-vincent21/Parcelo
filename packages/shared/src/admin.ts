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
