import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { Route } from "next";
import { Container } from "@/components/ui";
import { routes } from "@/config/routes";
import { getProfile } from "../lib/get-profile";
import { ProfileView } from "./profile-view";

/** Reads the session cookie, so it streams in behind the static shell. */
async function ProfileContent() {
  const profile = await getProfile();
  if (!profile) redirect(`${routes.login}?next=${encodeURIComponent(routes.profile)}` as Route);
  return <ProfileView profile={profile} />;
}

function ProfileSkeleton() {
  return (
    <div className="grid animate-pulse gap-6 lg:gap-8" aria-hidden="true">
      <div className="h-72 rounded-[2rem] bg-navy-900/90 sm:h-56" />
      <div className="grid gap-6 lg:grid-cols-5 lg:gap-8">
        <div className="h-64 rounded-[1.75rem] bg-white ring-1 ring-navy-900/8 lg:col-span-3" />
        <div className="h-64 rounded-[1.75rem] bg-white ring-1 ring-navy-900/8 lg:col-span-2" />
      </div>
    </div>
  );
}

/** /profile: the signed-in person's account. Visitors who aren't signed in go to /login. */
export function ProfilePage() {
  return (
    <section className="relative isolate overflow-hidden bg-linear-to-b from-cool-grey to-white py-10 sm:py-14">
      <div
        aria-hidden="true"
        className="absolute -top-48 right-0 -z-10 size-[40rem] rounded-full bg-brand-100/40 blur-3xl"
      />
      <Container>
        <Suspense fallback={<ProfileSkeleton />}>
          <ProfileContent />
        </Suspense>
      </Container>
    </section>
  );
}
