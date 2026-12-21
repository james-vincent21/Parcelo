import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { Route } from "next";
import { Container } from "@/components/ui";
import { routes } from "@/config/routes";
import { getAdmin } from "../lib/get-admin";
import { AdminDashboard } from "./admin-dashboard";

/** Reads the session cookie, so it streams in behind the static shell. */
async function AdminContent() {
  const result = await getAdmin();
  if (result.kind === "signed-out")
    redirect(`${routes.login}?next=${encodeURIComponent(routes.admin)}` as Route);
  if (result.kind === "not-admin") redirect(routes.profile);
  return <AdminDashboard me={result.me} />;
}

function AdminSkeleton() {
  return (
    <div className="grid animate-pulse grid-cols-1 gap-6" aria-hidden="true">
      <div className="h-16 w-64 rounded-2xl bg-navy-900/10" />
      <div className="h-12 rounded-full bg-white ring-1 ring-navy-900/8" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-32 rounded-[1.5rem] bg-white ring-1 ring-navy-900/8" />
        ))}
      </div>
    </div>
  );
}

/** /admin: Parcelo staff only. Everyone else is sent to their own home. */
export function AdminPage() {
  return (
    <section className="relative isolate min-h-[70vh] bg-linear-to-b from-cool-grey to-white py-10 sm:py-14">
      <Container>
        <Suspense fallback={<AdminSkeleton />}>
          <AdminContent />
        </Suspense>
      </Container>
    </section>
  );
}
