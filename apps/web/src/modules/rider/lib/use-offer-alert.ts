"use client";

import { useEffect, useRef } from "react";
import type { RiderOffer } from "@parcelo/shared";
import { unread } from "@/lib/unread";

/**
 * Makes a new job offer hard to miss: a chime, a buzz on phones, a count in
 * the tab title, and a system notification when the page isn't in front (if the
 * rider allowed notifications when going online).
 */
export function useOfferAlert(offer: RiderOffer | null | undefined) {
  const seen = useRef<string | null>(null);

  const offerId = offer?.id ?? null;
  useEffect(() => {
    unread.setOffer(offerId ? 1 : 0);
  }, [offerId]);
  useEffect(() => () => unread.setOffer(0), []);

  useEffect(() => {
    if (!offer || seen.current === offer.id) return;
    seen.current = offer.id;
    const miles = (offer.distanceToPickupKm / 1.609).toFixed(1);
    const text = `${offer.parcel.pickupArea} → ${offer.parcel.dropArea}, ${miles} mi from you. Tap to accept.`;

    chime();
    navigator.vibrate?.([300, 150, 300, 150, 300]);
    if (
      document.visibilityState !== "visible" &&
      "Notification" in window &&
      Notification.permission === "granted"
    ) {
      try {
        const note = new Notification("New Parcelo job", {
          body: text,
          tag: `offer-${offer.id}`,
          requireInteraction: true,
        });
        note.onclick = () => {
          window.focus();
          note.close();
        };
      } catch {
        // Some phones only allow notifications from a service worker; the chime still plays.
      }
    }
  }, [offer]);
}

/** Asks once for notification permission; call from a click (e.g. "Go online"). */
export function askForJobAlerts() {
  if ("Notification" in window && Notification.permission === "default") {
    void Notification.requestPermission().catch(() => undefined);
  }
  unlockSound();
}

let audio: AudioContext | null = null;

/** Browsers only play sound after a click on the page; this primes it. */
function unlockSound() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    audio = null;
  }
}

/** Three short rising beeps. */
function chime() {
  try {
    audio ??= new AudioContext();
    const ctx = audio;
    void ctx.resume();
    [0, 0.22, 0.44].forEach((at, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 660 + i * 220;
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + at);
      gain.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + 0.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + at);
      osc.stop(ctx.currentTime + at + 0.22);
    });
  } catch {
    // No sound available; the card and buzz still show.
  }
}
