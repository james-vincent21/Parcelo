import type { Metadata } from "next";
import { VerifyEmailPage } from "@/modules/auth";

export const metadata: Metadata = {
  title: "Verify your email",
  robots: { index: false },
};

export default function Page() {
  return (
    <main id="main" className="flex-1">
      <VerifyEmailPage />
    </main>
  );
}
