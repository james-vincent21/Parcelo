"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import { routes } from "@/config/routes";
import { authClient } from "@/lib/auth-client";
import { closeSocket } from "@/lib/socket";

/** Signs out here and everywhere this tab is connected, then goes home. */
export function useSignOut(after?: () => void) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const signOut = async () => {
    setBusy(true);
    const { error } = await authClient.signOut();
    setBusy(false);
    if (error) {
      toast.error("Couldn't sign you out. Please try again.");
      return;
    }
    closeSocket();
    after?.();
    toast.success("You're signed out. See you soon!");
    router.replace(routes.home);
    router.refresh();
  };
  return { signOut, busy };
}
