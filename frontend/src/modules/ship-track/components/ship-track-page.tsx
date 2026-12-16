import { PageHero } from "./page-hero";
import {
  ShippingSteps,
  ShipTrackCta,
  ShipTrackFaq,
  StatusGuide,
  TrackingFeatures,
} from "./page-sections";

/** The whole /ship-and-track page body, top to bottom. */
export function ShipTrackPage() {
  return (
    <>
      <PageHero />
      <ShippingSteps />
      <TrackingFeatures />
      <StatusGuide />
      <ShipTrackFaq />
      <ShipTrackCta />
    </>
  );
}
