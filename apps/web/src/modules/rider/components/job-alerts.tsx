"use client";

import { useState, useSyncExternalStore } from "react";
import { BellRing } from "lucide-react";
import { askForJobAlerts } from "../lib/use-offer-alert";

const noSubscribe = () => () => undefined;
const permissionNow = () => ("Notification" in window ? Notification.permission : "unsupported");

/**
 * "Turn on job alerts": lets the phone show a notification when a job comes
 * in while this tab is in the background. Hidden once allowed.
 */
export function JobAlerts() {
  const initial = useSyncExternalStore(noSubscribe, permissionNow, () => "unknown");
  const [asked, setAsked] = useState<NotificationPermission | null>(null);
  const permission = asked ?? initial;
  if (permission === "granted" || permission === "unknown" || permission === "unsupported") {
    return null;
  }
  if (permission === "denied") {
    return (
      <p className="mt-4 max-w-md text-sm text-amber-700">
        Notifications are blocked for this site. Allow them in your browser&apos;s site settings so
        you hear about jobs when this tab is in the background.
      </p>
    );
  }
  return (
    <button
      type="button"
      onClick={() => {
        askForJobAlerts();
        void Notification.requestPermission().then(setAsked, () => undefined);
      }}
      className="mt-4 inline-flex items-center gap-2 rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
    >
      <BellRing className="size-4" aria-hidden="true" />
      Turn on job alerts
    </button>
  );
}
