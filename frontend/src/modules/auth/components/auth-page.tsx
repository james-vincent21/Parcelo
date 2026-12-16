import { Container } from "@/components/ui";
import type { AuthMode } from "../data/auth-content";
import { AuthPanel } from "./auth-panel";
import { AuthShowcase } from "./auth-showcase";

/** /login and /register: the same page, opened on a different tab. */
export function AuthPage({ mode }: { mode: AuthMode }) {
  return (
    <section className="relative isolate overflow-hidden bg-linear-to-b from-cool-grey to-white py-10 sm:py-14 lg:py-16">
      <div
        aria-hidden="true"
        className="absolute -top-40 left-1/2 -z-10 size-[44rem] -translate-x-1/2 rounded-full bg-brand-100/40 blur-3xl lg:left-3/4"
      />
      <Container className="grid items-stretch gap-8 lg:grid-cols-[1fr_1.05fr] xl:gap-10">
        <AuthShowcase className="hidden lg:flex" />
        <div className="mx-auto flex w-full max-w-lg items-center lg:max-w-none">
          <AuthPanel initialMode={mode} />
        </div>
      </Container>
    </section>
  );
}
