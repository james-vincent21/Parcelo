import type { Metadata } from "next";
import { RiderPage } from "@/modules/rider";

export const metadata: Metadata = {
  title: "Rider dashboard",
  robots: { index: false },
};

export default function Page() {
  return (
    <main id="main" className="flex-1">
      <RiderPage />
    </main>
  );
}
