import { routes } from "@/config/routes";
import { SiteFooter, SiteHeader } from "@/components/layout";
import { ButtonLink } from "@/components/ui";

export default function NotFound() {
  // Outside the (marketing) group, so it adds the header and footer itself.
  return (
    <>
      <SiteHeader />
      <main
        id="main"
        className="flex flex-1 flex-col items-center justify-center px-5 py-24 text-center"
      >
        <p className="text-sm font-semibold tracking-wide text-brand-600 uppercase">404</p>
        <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-navy-900">
          Page not found
        </h1>
        <p className="mt-3 text-navy-800/75">The page you are looking for doesn&apos;t exist.</p>
        <ButtonLink href={routes.home} className="mt-8">
          Back to home
        </ButtonLink>
      </main>
      <SiteFooter />
    </>
  );
}
