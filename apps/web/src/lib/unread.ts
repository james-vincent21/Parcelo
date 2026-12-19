"use client";

import { useSyncExternalStore } from "react";

/**
 * What a signed-in person hasn't seen yet, shared by the header, the parcel
 * list, the chat and the tab title: unread chat per parcel, unread support
 * replies, and (riders) an open job offer.
 */
type Unread = {
  chat: Record<string, number>;
  support: number;
  offer: number;
};

let state: Unread = { chat: {}, support: 0, offer: 0 };
const listeners = new Set<() => void>();
const SERVER: Unread = { chat: {}, support: 0, offer: 0 };

function update(next: Partial<Unread>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

export const unread = {
  setChat: (chat: Record<string, number>) => update({ chat }),
  addChat: (parcelId: string) =>
    update({ chat: { ...state.chat, [parcelId]: (state.chat[parcelId] ?? 0) + 1 } }),
  clearChat: (parcelId: string) => {
    if (!state.chat[parcelId]) return;
    const chat = { ...state.chat };
    delete chat[parcelId];
    update({ chat });
  },
  setSupport: (support: number) => {
    if (state.support !== support) update({ support });
  },
  setOffer: (offer: number) => {
    if (state.offer !== offer) update({ offer });
  },
  reset: () => update({ chat: {}, support: 0, offer: 0 }),
  chatFor: (parcelId: string) => state.chat[parcelId] ?? 0,
};

/** Chats open on screen right now: a message there is read as it arrives. */
export const openChats = new Set<string>();

export function useUnread(): Unread & { chatTotal: number; total: number } {
  const current = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
    () => SERVER,
  );
  const chatTotal = Object.values(current.chat).reduce((sum, n) => sum + n, 0);
  return { ...current, chatTotal, total: chatTotal + current.support + current.offer };
}
