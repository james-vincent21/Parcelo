import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { Route } from "next";
import { Container } from "@/components/ui";
import { routes } from "@/config/routes";
import { getRider } from "../lib/get-rider";
import { RiderDashboard } from "./rider-dashboard";

/** Reads the session cookie, so it streams in behind the static shell. */
async function RiderContent() {
  const result = await getRider();
  if (result.kind === "signed-out") {
    redirect(`${routes.login}?next=${encodeURIComponent(routes.rider)}` as Route);
  }
  // Customers (and admins) have their own home.
  if (result.kind === "not-a-rider") redirect(routes.profile);
  return <RiderDashboard rider={result.rider} />;
}

function RiderSkeleton() {
  return (
    <div className="grid animate-pulse gap-6 lg:gap-8" aria-hidden="true">
      <div className="h-72 rounded-[2rem] bg-navy-900/90 sm:h-56" />
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-28 rounded-[1.5rem] bg-white ring-1 ring-navy-900/8" />
        ))}
      </div>
      <div className="h-64 rounded-[1.75rem] bg-white ring-1 ring-navy-900/8" />
    </div>
  );
}

/** /rider: the rider's dashboard. Visitors go to log in; customers go to /profile. */
export function RiderPage() {
  return (
    <section className="relative isolate overflow-hidden bg-linear-to-b from-cool-grey to-white py-10 sm:py-14">
      <div
        aria-hidden="true"
        className="absolute -top-48 right-0 -z-10 size-[40rem] rounded-full bg-brand-100/40 blur-3xl"
      />
      <Container>
        <Suspense fallback={<RiderSkeleton />}>
          <RiderContent />
        </Suspense>
      </Container>
    </section>
  );
}
