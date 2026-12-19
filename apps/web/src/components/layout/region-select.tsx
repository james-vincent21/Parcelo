import { Check, ChevronDown } from "lucide-react";

function UnionJack({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 60 30"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={className}
    >
      <clipPath id="uj-diag">
        <path d="M30 15h30v15zv15H0zH0V0zV0h30z" />
      </clipPath>
      <path d="M0 0v30h60V0z" fill="#012169" />
      <path d="M0 0l60 30m0-30L0 30" stroke="#fff" strokeWidth="6" />
      <path d="M0 0l60 30m0-30L0 30" clipPath="url(#uj-diag)" stroke="#C8102E" strokeWidth="4" />
      <path d="M30 0v30M0 15h60" stroke="#fff" strokeWidth="10" />
      <path d="M30 0v30M0 15h60" stroke="#C8102E" strokeWidth="6" />
    </svg>
  );
}

/**
 * Region picker. Parcelo serves the UK only for now, so it lists one region.
 * Uses native <details>, so it works without client-side JavaScript.
 */
export function RegionSelect() {
  return (
    <details className="group relative">
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full px-2 py-1.5 text-[15px] font-semibold text-navy-900 hover:bg-navy-50 [&::-webkit-details-marker]:hidden">
        <span className="size-7 overflow-hidden rounded-full ring-1 ring-navy-100">
          <UnionJack className="size-full" />
        </span>
        <span>UK</span>
        <span className="sr-only">: change region</span>
        <ChevronDown
          className="size-4 transition-transform group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <ul className="absolute right-0 z-50 mt-2 w-52 rounded-2xl bg-white p-2 shadow-card ring-1 ring-navy-100">
        <li className="flex items-center justify-between rounded-xl bg-navy-50 px-3 py-2.5 text-sm font-medium text-navy-900">
          United Kingdom
          <Check className="size-4 text-brand-600" aria-label="Selected" />
        </li>
      </ul>
    </details>
  );
}
