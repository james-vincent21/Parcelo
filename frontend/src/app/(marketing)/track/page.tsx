import type { Metadata } from "next";
import { ComingSoon } from "@/components/shared/coming-soon";

export const metadata: Metadata = { title: "Ship & Track" };

export default function Page() {
  return <ComingSoon title="Ship & Track" />;
}
