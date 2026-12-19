import { SiteFooter, SiteHeader } from "@/components/layout";
import { UnreadSync } from "@/modules/parcels";
import { SupportWidget } from "@/modules/support";

/** Every public page: header, the page, and the footer. */
export default function MarketingLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteHeader />
      {children}
      <SiteFooter />
      <SupportWidget />
      <UnreadSync />
    </>
  );
}
