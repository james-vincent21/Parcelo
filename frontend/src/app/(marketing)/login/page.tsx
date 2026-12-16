import type { Metadata } from "next";
import { AuthPage } from "@/modules/auth";

export const metadata: Metadata = { title: "Log in" };

export default function Page() {
  return (
    <main id="main" className="flex-1">
      <AuthPage mode="login" />
    </main>
  );
}
