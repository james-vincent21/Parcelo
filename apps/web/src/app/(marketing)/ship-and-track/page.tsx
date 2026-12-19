import type { Metadata } from "next";
import { ShipTrackPage, type SearchParams } from "@/modules/ship-track";

export const metadata: Metadata = {
  title: "Ship & Track",
  description:
    "Book a collection in minutes and track your parcel to the door with live status updates, your rider's details and in-app chat. UK-wide delivery with Parcelo.",
};

export default function Page({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main id="main" className="flex-1">
      <ShipTrackPage searchParams={searchParams} />
    </main>
  );
}
