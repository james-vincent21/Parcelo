import { KeyRound, Webhook, FlaskConical } from "lucide-react";
import { routes } from "@/config/routes";

/** Copy around the Partner API reference on /developers. */
export const developersContent = {
  badge: "Developers",
  title: "Parcelo Partner API",
  baseUrl: "https://www.parcelo.uk/api/partner/v1",
  facts: [
    { icon: KeyRound, label: "Client ID + Client Secret" },
    { icon: FlaskConical, label: "Sandbox for testing" },
    { icon: Webhook, label: "Signed webhooks" },
  ],
  access: {
    title: "Access is by invitation",
    body: "Create a customer account for your business, then ask Parcelo for API access. You get test credentials first, and live ones when your integration works.",
    cta: { label: "Create a business account", href: routes.register },
    more: { label: "How access works", href: "#1-getting-access" },
  },
} as const;
