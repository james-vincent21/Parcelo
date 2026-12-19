import type { Metadata } from "next";
import { DevelopersPage } from "@/modules/developers";

export const metadata: Metadata = {
  title: "Developers: Partner API",
  description:
    "The Parcelo Partner API: book same-day riders from your own website or app, track every step with signed webhooks, and test safely in the sandbox.",
};

export default function Page() {
  return (
    <main id="main" className="flex-1">
      <DevelopersPage />
    </main>
  );
}
