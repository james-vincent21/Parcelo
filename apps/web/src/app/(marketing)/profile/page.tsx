import type { Metadata } from "next";
import { ProfilePage } from "@/modules/account";

export const metadata: Metadata = {
  title: "My account",
  robots: { index: false },
};

export default function Page() {
  return (
    <main id="main" className="flex-1">
      <ProfilePage />
    </main>
  );
}
