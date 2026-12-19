import Link from "next/link";
import { ArrowRight, ChevronRight, Lock } from "lucide-react";
import { ButtonLink, Container } from "@/components/ui";
import { routes } from "@/config/routes";
import { developersContent } from "../data/developers-content";
import { loadPartnerDoc, type DocSection } from "../lib/render-doc";
import { CopyCode } from "./copy-code";
import styles from "./doc.module.css";

/**
 * /developers: the public Partner API reference. Anyone can read it; only
 * businesses Parcelo staff give credentials to (Admin -> API) can call it.
 * The text is content/partner-api.md, rendered on the server.
 */
export async function DevelopersPage() {
  const doc = await loadPartnerDoc();

  return (
    <>
      <Hero lead={doc.lead} />
      <Container className="grid grid-cols-1 gap-10 py-12 sm:py-16 lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:gap-14">
        <aside className="lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:self-start lg:overflow-y-auto">
          {/* Phones and tablets: folded away above the article. */}
          <details className="rounded-2xl border border-navy-100 bg-cool-grey px-5 py-4 lg:hidden">
            <summary className="cursor-pointer text-sm font-semibold text-navy-900">
              On this page
            </summary>
            <SectionList sections={doc.sections} className="mt-3" />
          </details>
          <div className="hidden lg:block">
            <p className="text-xs font-semibold tracking-wider text-navy-900/50 uppercase">
              On this page
            </p>
            <SectionList sections={doc.sections} className="mt-3" />
          </div>
        </aside>

        <CopyCode className={styles.doc}>
          <article dangerouslySetInnerHTML={{ __html: doc.html }} />
        </CopyCode>
      </Container>
    </>
  );
}

function SectionList({ sections, className }: { sections: DocSection[]; className?: string }) {
  return (
    <ol className={className}>
      {sections.map((section) => (
        <li key={section.id}>
          <a
            href={`#${section.id}`}
            className="flex gap-2.5 rounded-lg px-2 py-1.5 text-sm text-navy-900/70 transition-colors hover:bg-navy-50 hover:text-navy-900"
          >
            <span className="w-4 shrink-0 text-right font-semibold text-brand-600 tabular-nums">
              {section.number}
            </span>
            {section.title}
          </a>
        </li>
      ))}
    </ol>
  );
}

function Hero({ lead }: { lead: string }) {
  const { badge, title, baseUrl, facts, access } = developersContent;

  return (
    <section
      aria-labelledby="developers-title"
      className="relative isolate overflow-hidden bg-night pt-8 pb-14 text-white sm:pt-12 sm:pb-20"
    >
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgb(255_255_255/0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgb(255_255_255/0.035)_1px,transparent_1px)] bg-size-[42px_42px]" />
        <div className="absolute -top-48 right-[5%] size-140 rounded-full bg-navy-700/25 blur-3xl" />
        <div className="absolute -bottom-64 -left-40 size-120 rounded-full bg-brand-600/15 blur-3xl" />
      </div>

      <Container className="grid grid-cols-1 items-end gap-10 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-14">
        <div className="min-w-0">
          <nav aria-label="Breadcrumb">
            <ol className="flex items-center gap-1.5 text-sm text-white/55">
              <li>
                <Link href={routes.home} className="hover:text-white">
                  Home
                </Link>
              </li>
              <ChevronRight className="size-4" aria-hidden="true" />
              <li aria-current="page" className="font-medium text-white">
                {badge}
              </li>
            </ol>
          </nav>

          <h1
            id="developers-title"
            className="mt-6 text-[2.4rem] leading-[1.05] font-extrabold tracking-[-0.03em] sm:text-6xl"
          >
            {title}
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-white/70 sm:text-lg">
            {lead}
          </p>

          <CopyCode className="mt-8 max-w-2xl">
            <figure className="flex min-w-0 items-center gap-3 rounded-2xl bg-white/6 py-2 pr-2 pl-4 ring-1 ring-white/15">
              <figcaption className="shrink-0 text-xs font-semibold tracking-wider text-white/50 uppercase">
                Base URL
              </figcaption>
              <code className="min-w-0 flex-1 truncate font-mono text-sm text-white sm:text-[15px]">
                {baseUrl}
              </code>
              <button
                type="button"
                data-copy
                className="h-9 shrink-0 rounded-full bg-white/10 px-4 text-sm font-medium text-white transition-colors hover:bg-white hover:text-navy-900"
              >
                Copy
              </button>
            </figure>
          </CopyCode>

          <ul className="mt-6 flex flex-wrap gap-2">
            {facts.map(({ icon: Icon, label }) => (
              <li
                key={label}
                className="inline-flex items-center gap-2 rounded-full bg-white/6 px-3 py-1.5 text-sm text-white/85 ring-1 ring-white/15"
              >
                <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
                {label}
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-3xl bg-white p-6 text-navy-900 shadow-card sm:p-8">
          <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
            <Lock className="size-5" aria-hidden="true" />
          </span>
          <h2 className="mt-5 text-xl font-bold tracking-tight">{access.title}</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-navy-900/70">{access.body}</p>
          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">
            <ButtonLink href={access.cta.href}>
              {access.cta.label}
              <ArrowRight aria-hidden="true" />
            </ButtonLink>
            <a
              href={access.more.href}
              className="text-[15px] font-semibold text-navy-900 underline-offset-4 hover:underline"
            >
              {access.more.label}
            </a>
          </div>
        </div>
      </Container>
    </section>
  );
}
