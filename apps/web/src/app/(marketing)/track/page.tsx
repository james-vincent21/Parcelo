import { Suspense } from "react";
import type { Metadata } from "next";
import { Container } from "@/components/ui";
import { PublicTracking } from "@/modules/parcels";

export const metadata: Metadata = {
  title: "Track a parcel",
  description: "Enter your Parcelo tracking code to see where your parcel is, step by step.",
};

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

async function Tracking({ searchParams }: Props) {
  const { code } = await searchParams;
  return <PublicTracking initialCode={typeof code === "string" ? code : null} />;
}

/** /track?code=PCL-…: anyone with a tracking code. The tracking forms submit here. */
export default function Page({ searchParams }: Props) {
  return (
    <main id="main" className="flex-1">
      <section className="bg-linear-to-b from-cool-grey to-white py-14 sm:py-20">
        <Container>
          <h1 className="mb-8 text-center text-3xl font-bold tracking-tight text-navy-900 sm:text-5xl">
            Track a parcel
          </h1>
          <Suspense fallback={<PublicTracking />}>
            <Tracking searchParams={searchParams} />
          </Suspense>
        </Container>
      </section>
    </main>
  );
}
