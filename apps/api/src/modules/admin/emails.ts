import {
  BRAND,
  button,
  emailLayout,
  escapeHtml,
  eyebrow,
  paragraph,
  webUrl,
} from "../../lib/email/layout";
import type { Mail } from "../../lib/mailer";
import { ADMIN_INVITE_DAYS } from "../users";

/** Emails about joining Parcelo staff. */

/** "You're now a Parcelo admin": an existing account was made staff. */
export function adminPromotedEmail(input: { to: string; name: string; by: string }): Mail {
  const loginUrl = webUrl("/login");
  const by = escapeHtml(input.by);
  const { html, images } = emailLayout({
    title: "You're now a Parcelo admin",
    preheader: `${input.by} gave you access to the Parcelo admin panel.`,
    kicker: eyebrow("Staff access", "green"),
    heading: "You're now a Parcelo admin",
    body: `
      ${paragraph(`Hi ${escapeHtml(input.name.trim().split(/\s+/)[0] || "there")}, <strong>${by}</strong> gave your account access to the Parcelo admin panel: parcels, riders, users, pricing, support and API access.`)}
      ${paragraph("You've been signed out everywhere. Log in again to open the panel:")}
      <div style="margin:0 0 26px;">${button("Log in", loginUrl)}</div>
      ${paragraph(`If you didn't expect this, tell your team at once.`, `font-size:14px;color:${BRAND.muted};`)}`,
    reason: `You're getting this because ${input.to} was given staff access on Parcelo.`,
  });
  return {
    to: input.to,
    subject: "You're now a Parcelo admin",
    text: `${input.by} gave your account access to the Parcelo admin panel.\n\nYou've been signed out everywhere. Log in again: ${loginUrl}\n\nIf you didn't expect this, tell your team at once.`,
    html,
    images,
  };
}

/** "Join Parcelo staff": an invitation for an email with no account yet. */
export function adminInviteEmail(input: { to: string; by: string }): Mail {
  const registerUrl = webUrl("/register");
  const by = escapeHtml(input.by);
  const { html, images } = emailLayout({
    title: "You're invited to the Parcelo admin team",
    preheader: `${input.by} invited you to manage Parcelo.`,
    kicker: eyebrow("Staff invitation"),
    heading: "Join the Parcelo admin team",
    body: `
      ${paragraph(`<strong>${by}</strong> invited you to the Parcelo admin panel: parcels, riders, users, pricing, support and API access.`)}
      ${paragraph(`Create your account with <strong>${escapeHtml(input.to)}</strong> (this email, or Google with it). It becomes an admin account as soon as you verify the email.`)}
      <div style="margin:0 0 26px;">${button("Create your account", registerUrl)}</div>
      ${paragraph(`The invitation lasts ${ADMIN_INVITE_DAYS} days. If you didn't expect it, you can ignore this email.`, `font-size:14px;color:${BRAND.muted};`)}`,
    reason: `You're getting this because ${input.to} was invited to Parcelo staff.`,
  });
  return {
    to: input.to,
    subject: "You're invited to the Parcelo admin team",
    text: `${input.by} invited you to the Parcelo admin panel.\n\nCreate your account with ${input.to} (or Google with it): ${registerUrl}\nIt becomes an admin account as soon as you verify the email.\n\nThe invitation lasts ${ADMIN_INVITE_DAYS} days. If you didn't expect it, you can ignore this email.`,
    html,
    images,
  };
}

/** "Your admin access was removed." */
export function adminRemovedEmail(input: { to: string; by: string }): Mail {
  const { html, images } = emailLayout({
    title: "Your Parcelo admin access was removed",
    preheader: "Your account is a customer account again.",
    kicker: eyebrow("Staff access"),
    heading: "Your admin access was removed",
    body: `
      ${paragraph(`<strong>${escapeHtml(input.by)}</strong> removed your access to the Parcelo admin panel. Your account is a customer account again, and you've been signed out.`)}
      ${paragraph("If you think this is a mistake, ask your team.", `font-size:14px;color:${BRAND.muted};`)}`,
    reason: `You're getting this because ${input.to} had staff access on Parcelo.`,
  });
  return {
    to: input.to,
    subject: "Your Parcelo admin access was removed",
    text: `${input.by} removed your access to the Parcelo admin panel. Your account is a customer account again, and you've been signed out.`,
    html,
    images,
  };
}
