import {
  escapeHtml,
  eyebrow,
  button,
  emailLayout,
  paragraph,
  webUrl,
  BRAND,
  FONT,
} from "../../lib/email/layout";
import type { Mail } from "../../lib/mailer";

/** Emails about a parcel's journey. */

function detailRows(rows: [string, string][]): string {
  const cells = rows
    .map(
      ([label, value]) => `<tr>
        <td style="padding:8px 0;font-family:${FONT};font-size:14px;color:${BRAND.muted};width:130px;vertical-align:top;">${label}</td>
        <td style="padding:8px 0;font-family:${FONT};font-size:15px;font-weight:700;color:${BRAND.text};">${value}</td>
      </tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="pc-rise pc-d3"
    style="margin:0 0 26px;padding:16px 20px;background:${BRAND.tint};border-radius:16px;">${cells}</table>`;
}

const trackUrl = (code: string) => webUrl(`/ship-and-track?code=${encodeURIComponent(code)}`);

export function riderAssignedEmail(input: {
  to: string;
  trackingCode: string;
  riderName: string;
  riderPhone: string | null;
  deliveryOtp: string;
}): Mail {
  const code = escapeHtml(input.trackingCode);
  const rider = escapeHtml(input.riderName);
  const phone = input.riderPhone ? escapeHtml(input.riderPhone) : "Shown in the app";
  const { html, images } = emailLayout({
    title: "Your rider is on the way",
    preheader: `${input.riderName} is collecting parcel ${input.trackingCode}.`,
    hero: "hero-welcome",
    heroAlt: "A parcel on its way",
    kicker: eyebrow("Rider assigned", "green"),
    heading: "Your rider is on the way",
    body: `
      ${paragraph(`<strong>${rider}</strong> is heading to collect parcel <strong>${code}</strong>. You can call or chat with them from the tracking page.`)}
      ${detailRows([
        ["Tracking code", code],
        ["Rider", rider],
        ["Rider's phone", phone],
        [
          "Delivery code",
          `<span style="font-size:20px;letter-spacing:4px;color:${BRAND.red};">${escapeHtml(input.deliveryOtp)}</span>`,
        ],
      ])}
      ${paragraph("Give the <strong>delivery code</strong> to the person receiving the parcel. The rider needs it to finish the delivery.")}
      <div style="margin:0 0 26px;">${button("Track your parcel", trackUrl(input.trackingCode))}</div>`,
    reason: `You're getting this because you booked parcel ${input.trackingCode} on Parcelo.`,
  });
  return {
    to: input.to,
    subject: `Your rider ${input.riderName} is on the way (${input.trackingCode})`,
    text: `${input.riderName} is collecting parcel ${input.trackingCode}.\nRider's phone: ${input.riderPhone ?? "shown in the app"}\nDelivery code for the receiver: ${input.deliveryOtp}\n\nTrack: ${trackUrl(input.trackingCode)}`,
    html,
    images,
  };
}

export function deliveredEmail(input: {
  to: string;
  trackingCode: string;
  receiverName: string;
}): Mail {
  const code = escapeHtml(input.trackingCode);
  const { html, images } = emailLayout({
    title: "Delivered",
    preheader: `Parcel ${input.trackingCode} was delivered to ${input.receiverName}.`,
    hero: "hero-welcome",
    heroAlt: "Delivered",
    kicker: eyebrow("✓ Delivered", "green"),
    heading: "Your parcel has arrived",
    body: `
      ${paragraph(`Parcel <strong>${code}</strong> was delivered to <strong>${escapeHtml(input.receiverName)}</strong>. Thanks for sending with Parcelo.`)}
      <div style="margin:0 0 26px;">${button("Send another parcel", webUrl("/ship-and-track"))}</div>`,
    reason: `You're getting this because you booked parcel ${input.trackingCode} on Parcelo.`,
  });
  return {
    to: input.to,
    subject: `Delivered: ${input.trackingCode}`,
    text: `Parcel ${input.trackingCode} was delivered to ${input.receiverName}. Thanks for sending with Parcelo.`,
    html,
    images,
  };
}

export function stillSearchingEmail(input: { to: string; trackingCode: string }): Mail {
  const code = escapeHtml(input.trackingCode);
  const { html, images } = emailLayout({
    title: "Still finding a rider",
    preheader: `We're still looking for a rider for ${input.trackingCode}.`,
    kicker: eyebrow("Update"),
    heading: "We're still finding a rider",
    body: `
      ${paragraph(`Riders near your pickup are busy right now, so parcel <strong>${code}</strong> is taking longer than usual. We've widened the search and our team is on it.`)}
      ${paragraph("You don't need to do anything. If you'd rather not wait, you can cancel from the tracking page at no cost.")}
      <div style="margin:0 0 26px;">${button("View your parcel", trackUrl(input.trackingCode))}</div>`,
    reason: `You're getting this because you booked parcel ${input.trackingCode} on Parcelo.`,
  });
  return {
    to: input.to,
    subject: `Still finding a rider for ${input.trackingCode}`,
    text: `We're still looking for a rider for parcel ${input.trackingCode}. Our team is on it. You can cancel from the tracking page at no cost: ${trackUrl(input.trackingCode)}`,
    html,
    images,
  };
}

export function adminNoRiderEmail(input: {
  to: string;
  trackingCode: string;
  postcode: string;
  minutes: number;
}): Mail {
  const code = escapeHtml(input.trackingCode);
  const { html, images } = emailLayout({
    title: "Parcel waiting for a rider",
    preheader: `${input.trackingCode} has waited ${input.minutes} minutes.`,
    kicker: eyebrow("Action needed"),
    heading: "A parcel has no rider",
    body: `
      ${paragraph(`Parcel <strong>${code}</strong> (pickup ${escapeHtml(input.postcode)}) has waited <strong>${input.minutes} minutes</strong> without a rider, even at the widest search radius.`)}
      ${paragraph("Assign a rider by hand, or contact the customer.")}
      <div style="margin:0 0 26px;">${button("Open admin", webUrl("/admin"))}</div>`,
    reason: "You're getting this because you're a Parcelo admin.",
  });
  return {
    to: input.to,
    subject: `[Parcelo] No rider for ${input.trackingCode} after ${input.minutes} min`,
    text: `Parcel ${input.trackingCode} (pickup ${input.postcode}) has waited ${input.minutes} minutes without a rider. Open admin: ${webUrl("/admin")}`,
    html,
    images,
  };
}

export function riderOfflineEmail(input: { to: string; name: string }): Mail {
  const first = escapeHtml(input.name.split(" ")[0] ?? input.name);
  const { html, images } = emailLayout({
    title: "You're offline now",
    preheader: "Your online time is up. Go online again whenever you're ready.",
    kicker: eyebrow("Shift ended"),
    heading: `You're offline now, ${first}`,
    body: `
      ${paragraph("The time you chose to stay online is up, so we've set you offline and stopped sending you jobs.")}
      ${paragraph("Ready for more? Go online again from your rider dashboard, any time.")}
      <div style="margin:0 0 26px;">${button("Go online again", webUrl("/rider"))}</div>`,
    reason: "You're getting this because you're a Parcelo rider.",
  });
  return {
    to: input.to,
    subject: "You're offline now: go online again any time",
    text: `Hi ${input.name}, the time you chose to stay online is up, so you're offline now. Go online again any time: ${webUrl("/rider")}`,
    html,
    images,
  };
}

export function jobOfferEmail(input: {
  to: string;
  name: string;
  pickupPostcode: string;
  dropPostcode: string;
  parcelType: string;
  distanceKm: number;
  minutes: number;
}): Mail {
  const away = `${(input.distanceKm / 1.609344).toFixed(1)} miles`;
  const { html, images } = emailLayout({
    title: "New job near you",
    preheader: `${input.pickupPostcode} to ${input.dropPostcode}. Accept within ${input.minutes} minutes.`,
    kicker: eyebrow("New job"),
    heading: "A job is waiting for you",
    body: `
      ${paragraph(`There's a parcel to collect <strong>${away}</strong> from you. Open your dashboard and accept it within <strong>${input.minutes} minutes</strong>, or it goes to the next rider.`)}
      ${detailRows([
        ["Collect from", escapeHtml(input.pickupPostcode)],
        ["Deliver to", escapeHtml(input.dropPostcode)],
        ["Parcel", escapeHtml(input.parcelType)],
      ])}
      <div style="margin:0 0 26px;">${button("Open and accept", webUrl("/rider"))}</div>`,
    reason: "You're getting this because you're online as a Parcelo rider.",
  });
  return {
    to: input.to,
    subject: `New job: ${input.pickupPostcode} → ${input.dropPostcode} (accept within ${input.minutes} min)`,
    text: `A job is waiting: ${input.pickupPostcode} to ${input.dropPostcode} (${input.parcelType}), ${away} from you. Accept within ${input.minutes} minutes: ${webUrl("/rider")}`,
    html,
    images,
  };
}
