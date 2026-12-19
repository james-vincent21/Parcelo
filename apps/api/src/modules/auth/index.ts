/** Public API of the auth module. Other modules import from here only. */
export { auth, revokeUserSessions, type Session } from "./auth";
export {
  countAuthEvents,
  ensureAuthEventIndexes,
  isBanned,
  lastLogins,
  listAuthEvents,
  onAuthActivity,
} from "./activity";
export type { AuthEventDoc } from "./activity";
export { authRouter } from "./auth.router";
export { requireAuth, requireRole } from "./require-auth";
export { hashPassword } from "./password";
