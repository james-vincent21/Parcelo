"use client";

import { ArrowRight } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { routes } from "@/config/routes";
import { useSession } from "@/lib/auth-client";

/**
 * The home highlight's main button: "Explore Ship & Track", or for riders
 * (who don't ship parcels) "My deliveries". Client-side, so the home page
 * stays static.
 */
export function ShipTrackCta({ label }: { label: string }) {
  const { data } = useSession();
  const rider = data?.user.role === "rider";
  return (
    <ButtonLink href={routes.shipTrack} variant="navy" size="lg" className="group">
      {rider ? "My deliveries" : label}
      <ArrowRight className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
    </ButtonLink>
  );
}
