/** Public API of the chat module: customer <-> rider messages per parcel. */
export {
  ensureChatIndexes,
  listMessages,
  markChatRead,
  sendMessage,
  unreadChats,
} from "./chat.service";
export type { ChatUser } from "./chat.service";
