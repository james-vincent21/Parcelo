import type { Metadata } from "next";
import { ForgotPasswordPage } from "@/modules/auth";

export const metadata: Metadata = {
  title: "Reset your password",
  robots: { index: false },
};

export default function Page() {
  return (
    <main id="main" className="flex-1">
      <ForgotPasswordPage />
    </main>
  );
}
