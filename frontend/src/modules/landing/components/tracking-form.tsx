import Form from "next/form";
import { ArrowRight, Package } from "lucide-react";
import { routes } from "@/config/routes";
import { heroContent } from "../data/hero-content";

/**
 * Submits as GET /track?code=XXXX. `next/form` turns that into a client-side
 * navigation, so no client JavaScript of our own is needed here.
 *
 * The placeholder is drawn with CSS instead of the `placeholder` attribute so it
 * can be shorter on phones: the spans show only while the input is empty
 * (`peer-placeholder-shown`), and the real label is the sr-only <label>.
 */
export function TrackingForm() {
  const { label, placeholder, placeholderShort, submitLabel } = heroContent.tracking;

  return (
    <Form
      action={routes.track}
      className="flex w-full max-w-[max(57%,13.5rem)] items-center gap-2 rounded-full bg-white py-1 pr-1 pl-3 shadow-card ring-1 ring-navy-100 transition-shadow focus-within:ring-2 focus-within:ring-navy-300 sm:gap-2.5 sm:py-1.5 sm:pr-1.5 sm:pl-4 lg:max-w-xl lg:gap-3 lg:py-2 lg:pr-2 lg:pl-6"
    >
      <Package
        className="size-5 shrink-0 text-navy-900 sm:size-6 lg:size-7"
        strokeWidth={1.5}
        aria-hidden="true"
      />
      <label htmlFor="tracking-code" className="sr-only">
        {label}
      </label>
      <div className="relative min-w-0 flex-1">
        <input
          id="tracking-code"
          name="code"
          type="text"
          required
          autoComplete="off"
          spellCheck={false}
          placeholder=" "
          className="peer w-full bg-transparent py-2 text-[13px] text-navy-900 outline-none sm:py-2.5 sm:text-[15px] lg:py-3 lg:text-[17px]"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 hidden items-center truncate text-[13px] text-navy-900/45 peer-placeholder-shown:flex sm:text-[15px] lg:text-[17px]"
        >
          <span className="sm:hidden">{placeholderShort}</span>
          <span className="hidden sm:inline">{placeholder}</span>
        </span>
      </div>
      <button
        type="submit"
        aria-label={submitLabel}
        className="inline-flex h-9 w-12 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white shadow-md shadow-brand-900/25 transition-colors hover:bg-brand-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-500 sm:h-11 sm:w-16 lg:h-14 lg:w-22"
      >
        <ArrowRight className="size-4 sm:size-5 lg:size-6" aria-hidden="true" />
      </button>
    </Form>
  );
}
