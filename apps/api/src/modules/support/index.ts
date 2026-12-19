/** Public API of the support module: the help desk between users and staff. */
export { supportRouter } from "./support.router";
export {
  ensureSupportIndexes,
  listThreads,
  setThreadStatus,
  unreadForStaff,
} from "./support.service";
export type { SupportUser } from "./support.service";
