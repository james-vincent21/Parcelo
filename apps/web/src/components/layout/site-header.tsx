import { marketingNav } from "@/config/navigation";
import { Container } from "@/components/ui";
import { HeaderAccount } from "./account-actions";
import { Logo } from "./logo";
import { MainNav } from "./main-nav";
import { MobileNav } from "./mobile-nav";
import { RegionSelect } from "./region-select";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50">
      {/*
        The frosted background lives on its own layer, not on <header>: an
        element with backdrop-filter becomes the containing block for its
        position:fixed descendants, which would trap the full-screen mobile
        menu inside the 80px header.
      */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-white/75 backdrop-blur-md supports-backdrop-filter:bg-white/60"
      />
      {/* h-20: the landing hero uses -mt-20 to slide under this header. Keep them in sync. */}
      <Container className="flex h-20 items-center gap-6 xl:gap-10">
        <Logo />

        <nav aria-label="Main" className="hidden lg:block">
          <MainNav />
        </nav>

        <div className="ml-auto hidden items-center gap-4 lg:flex">
          {/* Not enough room next to the nav at lg; shown from xl up. */}
          <div className="hidden items-center gap-4 xl:flex">
            <RegionSelect />
            <span className="h-7 w-px bg-navy-200" aria-hidden="true" />
          </div>
          <HeaderAccount />
        </div>

        <div className="ml-auto lg:hidden">
          <MobileNav items={marketingNav} />
        </div>
      </Container>
    </header>
  );
}
