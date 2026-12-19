import type { Metadata } from "next";
import { AdminPage } from "@/modules/admin";

export const metadata: Metadata = {
  title: "Admin panel",
  robots: { index: false },
};

export default function Page() {
  return (
    <main id="main" className="flex-1">
      <AdminPage />
    </main>
  );
}
