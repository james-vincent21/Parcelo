/** Public API of the chat module: customer <-> rider messages per parcel. */
export {
  assertChatOpen,
  ensureChatIndexes,
  limitChatRate,
  listMessages,
  markChatRead,
  messagesOf,
  onChatMessage,
  postChatMessage,
  sendMessage,
  unreadChats,
} from "./chat.service";
export type { ChatParcel, ChatSender, ChatUser } from "./chat.service";
