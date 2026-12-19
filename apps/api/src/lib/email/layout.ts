import { env } from "../../config/env";
import type { InlineImage } from "../mailer";
import { emailImage, type EmailImage } from "./images";

/**
 * The Parcelo email frame: logo, an animated hero picture, the message, and
 * the footer. Every template in the API builds on this.
 *
 * Built for email clients, not browsers: tables for layout and inline styles
 * for everything that matters, because Gmail and Outlook drop much of CSS.
 * The <style> block only adds extras where supported (Apple Mail, iOS, many
 * phone apps): entrance animations, hover, and a tighter phone layout. A
 * client that ignores it still shows the full email.
 */

export const BRAND = {
  navy: "#102c5b",
  navyDeep: "#0a1f45",
  red: "#e31837",
  redDark: "#c8102e",
  green: "#0e9f6e",
  greenSoft: "#e7f8f0",
  page: "#eef1f6",
  tint: "#f2f5fb",
  line: "#dfe5ef",
  text: "#0d1933",
  body: "#3c4659",
  muted: "#6b7486",
} as const;

export const FONT = `-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif`;
export const MONO = `'SFMono-Regular',Menlo,Consolas,'Liberation Mono',monospace`;

export function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char,
  );
}

/** A link on the website, e.g. webUrl("/login"). */
export const webUrl = (path: string) => `${env.WEB_ORIGIN}${path}`;

/** Animations and phone tweaks, for clients that read <style>. */
const STYLE = `
  @keyframes pc-rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
  @keyframes pc-pop { 0% { opacity: 0; transform: translateY(8px) scale(.6); } 70% { opacity: 1; transform: scale(1.08); } 100% { opacity: 1; transform: none; } }
  @keyframes pc-glow { 0%, 100% { box-shadow: 0 0 0 0 rgba(227,24,55,.35); } 50% { box-shadow: 0 0 0 8px rgba(227,24,55,0); } }
  .pc-rise { animation: pc-rise .7s cubic-bezier(.2,.7,.3,1) both; }
  .pc-d1 { animation-delay: .1s; } .pc-d2 { animation-delay: .2s; } .pc-d3 { animation-delay: .3s; }
  .pc-d4 { animation-delay: .4s; } .pc-d5 { animation-delay: .5s; } .pc-d6 { animation-delay: .6s; }
  .pc-char { animation: pc-pop .55s cubic-bezier(.2,.8,.3,1.2) both; }
  .pc-btn { animation: pc-glow 2.4s ease-in-out 1.2s infinite; }
  .pc-btn:hover { background: ${BRAND.redDark} !important; }
  a.pc-link:hover { text-decoration: underline !important; }
  @media (max-width: 520px) {
    .pc-pad { padding-left: 22px !important; padding-right: 22px !important; }
    .pc-h1 { font-size: 24px !important; }
    .pc-char { width: 38px !important; height: 50px !important; font-size: 24px !important; }
  }
  @media (prefers-reduced-motion: reduce) {
    .pc-rise, .pc-char, .pc-btn { animation: none !important; }
  }
`;

/** A red pill button. */
export function button(label: string, href: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" class="pc-rise pc-d4"><tr>
    <td class="pc-btn" style="border-radius:999px;background:${BRAND.red};">
      <a href="${href}" class="pc-btn" style="display:inline-block;padding:15px 30px;border-radius:999px;background:${BRAND.red};color:#ffffff;font-family:${FONT};font-size:16px;font-weight:700;text-decoration:none;">${label}&nbsp;&rarr;</a>
    </td>
  </tr></table>`;
}

/** A small rounded label above the heading. */
export function eyebrow(label: string, tone: "red" | "green" = "red"): string {
  const [bg, fg] = tone === "green" ? [BRAND.greenSoft, BRAND.green] : ["#fdecef", BRAND.red];
  return `<span class="pc-rise" style="display:inline-block;padding:6px 14px;border-radius:999px;background:${bg};color:${fg};font-family:${FONT};font-size:13px;font-weight:700;letter-spacing:.2px;">${label}</span>`;
}

export function paragraph(html: string, extra = ""): string {
  return `<p class="pc-rise pc-d2" style="margin:0 0 20px;font-family:${FONT};font-size:16px;line-height:1.65;color:${BRAND.body};${extra}">${html}</p>`;
}

type LayoutInput = {
  /** <title>, and what screen readers announce. */
  title: string;
  /** The grey preview line in the inbox, after the subject. */
  preheader: string;
  hero?: Extract<EmailImage, "hero-code" | "hero-welcome">;
  /** Short description of the hero picture, for screen readers. */
  heroAlt?: string;
  heading: string;
  /** Goes above the heading, e.g. eyebrow("Account created"). */
  kicker?: string;
  /** The message, built from the helpers above. */
  body: string;
  /** Why this email was sent, in the footer. */
  reason: string;
};

/** Builds a complete email: its HTML and the images that HTML shows. */
export function emailLayout(input: LayoutInput): { html: string; images: InlineImage[] } {
  const logo = emailImage("logo");
  const mark = emailImage("mark");
  const hero = input.hero ? emailImage(input.hero) : null;
  const images = hero ? [logo, hero, mark] : [logo, mark];

  const heroRow = hero
    ? `<tr><td style="padding:0 20px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
          <td style="background:${BRAND.tint};border-radius:20px;overflow:hidden;line-height:0;font-size:0;">
            <img src="cid:${hero.cid}" width="520" alt="${escapeHtml(input.heroAlt ?? "")}" style="display:block;width:100%;max-width:520px;height:auto;border:0;border-radius:20px;" />
          </td>
        </tr></table>
      </td></tr>`
    : "";

  const html = `<!doctype html>
<html lang="en-GB" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="x-apple-disable-message-reformatting" />
  <meta name="color-scheme" content="light" />
  <meta name="supported-color-schemes" content="light" />
  <title>${escapeHtml(input.title)}</title>
  <style>${STYLE}</style>
</head>
<body style="margin:0;padding:0;background:${BRAND.page};-webkit-text-size-adjust:100%;">
  <div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeHtml(input.preheader)}${"&#8199;&#65279;&#847;".repeat(40)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND.page};">
    <tr><td align="center" style="padding:32px 12px 40px;">

      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;background:#ffffff;border-radius:28px;overflow:hidden;box-shadow:0 24px 60px -30px rgba(13,25,51,.35);">
        <tr><td style="line-height:0;font-size:0;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
            <td width="72%" height="6" style="background:${BRAND.navy};line-height:6px;font-size:0;">&nbsp;</td>
            <td width="28%" height="6" style="background:${BRAND.red};line-height:6px;font-size:0;">&nbsp;</td>
          </tr></table>
        </td></tr>

        <tr><td align="center" style="padding:28px 32px 22px;">
          <a href="${webUrl("/")}" style="text-decoration:none;">
            <img src="cid:${logo.cid}" width="168" height="44" alt="Parcelo UK" style="display:block;width:168px;height:auto;border:0;" />
          </a>
        </td></tr>

        ${heroRow}

        <tr><td class="pc-pad" style="padding:30px 40px 6px;">
          ${input.kicker ? `<div style="margin:0 0 14px;">${input.kicker}</div>` : ""}
          <h1 class="pc-h1 pc-rise pc-d1" style="margin:0 0 14px;font-family:${FONT};font-size:28px;line-height:1.25;font-weight:800;letter-spacing:-.4px;color:${BRAND.text};">${input.heading}</h1>
          ${input.body}
        </td></tr>

        <tr><td class="pc-pad" style="padding:14px 40px 36px;">
          <p style="margin:0;font-family:${FONT};font-size:15px;line-height:1.6;color:${BRAND.body};">
            Cheers,<br /><strong style="color:${BRAND.text};">The Parcelo team</strong>
          </p>
        </td></tr>
      </table>

      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
        <tr><td align="center" style="padding:28px 24px 0;font-family:${FONT};">
          <img src="cid:${mark.cid}" width="32" height="28" alt="" style="display:block;width:32px;height:auto;border:0;margin:0 auto 12px;" />
          <p style="margin:0 0 8px;font-size:14px;font-weight:700;color:${BRAND.text};">Parcelo &middot; Delivering across the UK</p>
          <p style="margin:0 0 14px;font-size:13px;line-height:1.6;">
            <a href="${webUrl("/track")}" class="pc-link" style="color:${BRAND.navy};text-decoration:none;font-weight:600;">Track a parcel</a>
            <span style="color:#b5bccb;">&nbsp;&middot;&nbsp;</span>
            <a href="${webUrl("/ship-and-track")}" class="pc-link" style="color:${BRAND.navy};text-decoration:none;font-weight:600;">How it works</a>
            <span style="color:#b5bccb;">&nbsp;&middot;&nbsp;</span>
            <a href="${webUrl("/contact")}" class="pc-link" style="color:${BRAND.navy};text-decoration:none;font-weight:600;">Help</a>
          </p>
          <p style="margin:0;font-size:12px;line-height:1.6;color:${BRAND.muted};">
            ${escapeHtml(input.reason)}<br />
            &copy; ${new Date().getFullYear()} Parcelo. Licensed in England and Wales.
          </p>
        </td></tr>
      </table>

    </td></tr>
  </table>
</body>
</html>`;

  return { html, images };
}
