import { SiteFooter, SiteHeader } from "@/components/layout";

/** Every public page: header, the page, and the footer. */
export default function MarketingLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteHeader />
      {children}
      <SiteFooter />
    </>
  );
}
