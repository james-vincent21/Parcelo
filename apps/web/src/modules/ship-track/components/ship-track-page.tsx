import { Suspense, type ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { Container, ButtonLink } from "@/components/ui";
import { routes } from "@/config/routes";
import { CustomerShipTrack, PublicTracking, RiderDeliveries } from "@/modules/parcels";
import { getViewer } from "../lib/get-viewer";
import { PageHero } from "./page-hero";
import {
  ShippingSteps,
  ShipTrackCta,
  ShipTrackFaq,
  StatusGuide,
  TrackingFeatures,
} from "./page-sections";

export type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * /ship-and-track, by who is looking:
 * - visitors: how it works (and a parcel's public status with ?code=)
 * - customers: book a delivery and follow every parcel live
 * - riders: "My deliveries"
 * - staff: look up any parcel, and a way to the admin panel
 */
export function ShipTrackPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<PageHero />}>
      <ShipTrackForViewer searchParams={searchParams} />
    </Suspense>
  );
}

async function ShipTrackForViewer({ searchParams }: { searchParams: SearchParams }) {
  const [params, viewer] = await Promise.all([searchParams, getViewer()]);
  const code = typeof params.code === "string" ? params.code : null;

  if (!viewer) {
    return (
      <>
        {code ? (
          <Shell eyebrow="Track a parcel" title="Where's my parcel?">
            <PublicTracking initialCode={code} />
          </Shell>
        ) : (
          <PageHero />
        )}
        <ShippingSteps />
        <TrackingFeatures />
        <StatusGuide />
        <ShipTrackFaq />
        <ShipTrackCta />
      </>
    );
  }

  const firstName = viewer.name.split(/\s+/)[0] ?? viewer.name;

  if (viewer.role === "rider") {
    return (
      <Shell eyebrow={`Rider · ${firstName}`} title="My deliveries">
        <RiderDeliveries />
      </Shell>
    );
  }

  if (viewer.role === "admin") {
    return (
      <Shell eyebrow="Parcelo staff" title="Track any parcel">
        <div className="grid gap-6">
          <PublicTracking initialCode={code} />
          <div className="mx-auto">
            <ButtonLink href={routes.admin} variant="navy">
              <ShieldCheck aria-hidden="true" /> Open the admin panel
            </ButtonLink>
          </div>
        </div>
      </Shell>
    );
  }

  return (
    <Shell eyebrow={`Hello, ${firstName}`} title="Ship & Track">
      <CustomerShipTrack
        me={{ id: viewer.id, name: viewer.name, phone: viewer.phone }}
        initialCode={code}
      />
    </Shell>
  );
}

function Shell({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="relative isolate overflow-hidden bg-linear-to-b from-cool-grey to-white py-10 sm:py-14">
      <div
        aria-hidden="true"
        className="absolute -top-48 right-0 -z-10 size-[40rem] rounded-full bg-brand-100/40 blur-3xl"
      />
      <Container>
        <p className="text-sm font-semibold tracking-wide text-brand-600 uppercase motion-safe:animate-fade-up">
          {eyebrow}
        </p>
        <h1 className="mt-1 mb-8 text-3xl font-bold tracking-tight text-navy-900 motion-safe:animate-fade-up sm:text-4xl">
          {title}
        </h1>
        {children}
      </Container>
    </section>
  );
}
