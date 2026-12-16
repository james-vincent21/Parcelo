import { ArrowLeft, Construction } from "lucide-react";
import { routes } from "@/config/routes";
import { ButtonLink } from "@/components/ui";

/** Placeholder body for routes the header and hero already link to. */
export function ComingSoon({ title }: { title: string }) {
  return (
    <main
      id="main"
      className="flex flex-1 flex-col items-center justify-center px-5 py-24 text-center"
    >
      <span className="inline-flex size-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
        <Construction className="size-7" aria-hidden="true" />
      </span>
      <h1 className="mt-6 text-3xl font-bold tracking-tight text-navy-900">{title}</h1>
      <p className="mt-3 max-w-md text-navy-700/80">This page is coming soon.</p>
      <ButtonLink href={routes.home} variant="outline" className="mt-8">
        <ArrowLeft aria-hidden="true" />
        Back to home
      </ButtonLink>
    </main>
  );
}
