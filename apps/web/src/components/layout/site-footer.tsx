import Form from "next/form";
import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";
import { cacheLife } from "next/cache";
import { Container } from "@/components/ui";
import { footerNav } from "@/config/navigation";
import { routes } from "@/config/routes";
import { siteConfig } from "@/config/site";
import { Logo } from "./logo";

/**
 * The year for the copyright line. Reading the clock during prerender isn't
 * allowed with cacheComponents, so it's cached (Next's documented pattern for
 * a footer year): it only needs to change once a year.
 */
async function getCurrentYear() {
  "use cache";
  cacheLife("max");
  return new Date().getFullYear();
}

/** Site-wide footer: brand, a quick tracking form, link columns, legal line. */
export async function SiteFooter() {
  const year = await getCurrentYear();

  return (
    <footer className="relative isolate overflow-hidden bg-night text-white">
      <div aria-hidden="true" className="h-1.5 bg-brand-600" />
      <div
        aria-hidden="true"
        className="absolute -top-40 -right-40 -z-10 size-120 rounded-full bg-navy-700/30 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="absolute -bottom-48 -left-32 -z-10 size-96 rounded-full bg-brand-600/12 blur-3xl"
      />

      <Container className="pt-16 pb-8 lg:pt-20">
        <div className="grid gap-12 lg:grid-cols-[1.5fr_3fr] lg:gap-10">
          <div className="max-w-sm">
            <Logo tone="light" withSlogan />
            <p className="mt-5 text-[15px] leading-relaxed text-white/65">
              {siteConfig.description}
            </p>

            <Form action={routes.track} className="mt-7">
              <label
                htmlFor="footer-tracking-code"
                className="text-sm font-semibold tracking-wide text-white/90"
              >
                Track a parcel
              </label>
              <div className="mt-3 flex items-center gap-2 rounded-full bg-white/6 p-1.5 pl-4 ring-1 ring-white/15 transition-shadow focus-within:ring-2 focus-within:ring-white/40">
                <input
                  id="footer-tracking-code"
                  name="code"
                  type="text"
                  required
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Tracking number"
                  className="min-w-0 flex-1 bg-transparent py-2 text-[15px] text-white outline-none placeholder:text-white/40"
                />
                <button
                  type="submit"
                  aria-label="Track parcel"
                  className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white transition-colors hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <ArrowRight className="size-4" aria-hidden="true" />
                </button>
              </div>
            </Form>
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3">
            {footerNav.map((group) => (
              <nav key={group.title} aria-label={group.title}>
                <h2 className="text-sm font-semibold tracking-wide text-white">{group.title}</h2>
                <ul className="mt-5 space-y-3.5">
                  {group.items.map((item) => (
                    <li key={item.label}>
                      <Link
                        href={item.href}
                        className="group inline-flex items-center text-[15px] text-white/65 transition-colors hover:text-white"
                      >
                        {/* Small red dash slides in on hover. */}
                        <span
                          aria-hidden="true"
                          className="h-0.5 w-0 rounded-full bg-brand-600 transition-all duration-300 group-hover:mr-1.5 group-hover:w-3"
                        />
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-4 border-t border-white/10 pt-8 text-sm text-white/50 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {siteConfig.name}. All rights reserved. Licensed in England and Wales.
          </p>
          <p className="inline-flex items-center gap-2">
            <MapPin className="size-4 text-brand-600" aria-hidden="true" />
            {siteConfig.slogan}
          </p>
        </div>
      </Container>
    </footer>
  );
}
