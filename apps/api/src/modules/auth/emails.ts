import { OTP, type OtpPurpose } from "@parcelo/shared";
import {
  BRAND,
  FONT,
  MONO,
  button,
  emailLayout,
  escapeHtml,
  eyebrow,
  paragraph,
  webUrl,
} from "../../lib/email/layout";
import type { Mail } from "../../lib/mailer";

/** Auth emails: codes, the welcome email, and "you already have an account". */

const minutes = Math.round(OTP.expiresInSeconds / 60);
const firstName = (name: string) => name.trim().split(/\s+/)[0] || "there";

const otpCopy: Record<
  OtpPurpose,
  { subject: (code: string) => string; kicker: string; heading: string; intro: string }
> = {
  "email-verification": {
    subject: (code) => `${code} is your Parcelo verification code`,
    kicker: "Verify your email",
    heading: "Here's your code",
    intro: "Enter this code to confirm your email and finish creating your Parcelo account.",
  },
  "forget-password": {
    subject: (code) => `${code} is your Parcelo password reset code`,
    kicker: "Password reset",
    heading: "Reset your password",
    intro: "Enter this code to choose a new password for your Parcelo account.",
  },
};

/** The code as six boxes, one character each, popping in one after another. */
function codeBoxes(code: string): string {
  const cells = [...code]
    .map(
      (
        char,
        i,
      ) => `<td class="pc-char pc-d${i + 1}" align="center" valign="middle" width="46" height="58"
        style="width:46px;height:58px;border-radius:14px;background:${BRAND.tint};border:2px solid #cdd8ec;font-family:${MONO};font-size:28px;font-weight:800;color:${BRAND.navy};">${escapeHtml(char)}</td>`,
    )
    .join(`<td width="8" style="width:8px;font-size:0;">&nbsp;</td>`);
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:6px auto 12px;"><tr>${cells}</tr></table>`;
}

/** A row of small facts: "⏱ Expires in 10 minutes · 🔒 Works once". */
function facts(items: string[]): string {
  return `<p class="pc-rise pc-d3" style="margin:0 0 26px;text-align:center;font-family:${FONT};font-size:13px;line-height:1.6;color:${BRAND.muted};">${items.join(
    `<span style="color:#c3cad8;">&nbsp;&nbsp;&middot;&nbsp;&nbsp;</span>`,
  )}</p>`;
}

/** A soft box for a security tip or a note. */
function note(html: string, tone: "amber" | "blue" = "amber"): string {
  const [bg, border] = tone === "amber" ? ["#fff8eb", "#f6d48b"] : [BRAND.tint, BRAND.line];
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="pc-rise pc-d5"><tr>
    <td style="padding:16px 18px;border-radius:16px;background:${bg};border:1px solid ${border};font-family:${FONT};font-size:14px;line-height:1.6;color:${BRAND.body};">${html}</td>
  </tr></table>`;
}

export function otpEmail({
  email,
  otp,
  purpose,
}: {
  email: string;
  otp: string;
  purpose: OtpPurpose;
}): Mail {
  const copy = otpCopy[purpose];
  const { html, images } = emailLayout({
    title: copy.subject(otp),
    preheader: `${copy.intro} It expires in ${minutes} minutes.`,
    hero: "hero-code",
    heroAlt: "An envelope with your secure Parcelo code",
    kicker: eyebrow(copy.kicker),
    heading: copy.heading,
    body: `
      ${paragraph(copy.intro)}
      ${codeBoxes(otp)}
      ${facts([
        "Letters &amp; numbers",
        `&#9201;&nbsp;Expires in <strong style="color:${BRAND.text};">${minutes}&nbsp;minutes</strong>`,
        "&#128274;&nbsp;Works once",
      ])}
      ${note(
        `<strong style="color:${BRAND.text};">Keep this code to yourself.</strong> Parcelo staff and riders will never ask for it. Didn't ask for a code? You can ignore this email: your account is safe.`,
      )}`,
    reason: `You're getting this because someone used ${email} on Parcelo.`,
  });

  return {
    to: email,
    subject: copy.subject(otp),
    text: [
      copy.intro,
      "",
      `Your code: ${otp}`,
      "",
      `It's ${OTP.length} letters and numbers, expires in ${minutes} minutes and works once.`,
      "Never share it: Parcelo will never ask you for it. If you didn't ask for it, you can ignore this email.",
      "",
      "The Parcelo team",
    ].join("\n"),
    html,
    images,
  };
}

type WelcomeUser = { name: string; email: string; role?: string | null };

/** "Account created": sent once an account is ready (email verified, or a Google sign-up). */
export function welcomeEmail(user: WelcomeUser): Mail {
  const isRider = user.role === "rider";
  const name = escapeHtml(firstName(user.name));

  const steps: [mark: string, title: string, detail: string, done: boolean][] = isRider
    ? [
        ["&#10003;", "Account created", "You're in. Nice one!", true],
        [
          "2",
          "Add your vehicle and documents",
          "Right to work, ID and insurance. Opening soon.",
          false,
        ],
        ["3", "Parcelo approval", "We check new riders within 2 working days.", false],
        ["4", "Go online and earn", "The nearest parcels are offered to you first.", false],
      ]
    : [
        ["1", "Book a delivery", "Add the pickup and drop-off, choose how fast.", false],
        ["2", "The nearest rider collects", "Same-day delivery, door to door.", false],
        ["3", "Track and chat", "Follow every step and message your rider.", false],
      ];

  const stepRows = steps
    .map(
      ([mark, title, detail, done], i) => `<tr class="pc-rise pc-d${i + 2}">
        <td width="40" valign="top" style="padding:0 14px 18px 0;">
          <div style="width:34px;height:34px;line-height:34px;border-radius:999px;text-align:center;font-family:${FONT};font-size:15px;font-weight:800;${
            done
              ? `background:${BRAND.green};color:#ffffff;`
              : `background:#fdecef;color:${BRAND.red};`
          }">${mark}</div>
        </td>
        <td valign="top" style="padding:0 0 18px;font-family:${FONT};">
          <p style="margin:4px 0 2px;font-size:16px;font-weight:700;color:${BRAND.text};">${title}</p>
          <p style="margin:0;font-size:14px;line-height:1.5;color:${BRAND.muted};">${detail}</p>
        </td>
      </tr>`,
    )
    .join("");

  const account = [
    ["Name", escapeHtml(user.name)],
    ["Email", escapeHtml(user.email)],
    [
      "Account type",
      isRider
        ? `Rider <span style="display:inline-block;margin-left:6px;padding:2px 9px;border-radius:999px;background:#fff4dc;color:#a15c07;font-size:12px;font-weight:700;">Pending approval</span>`
        : "Customer",
    ],
  ]
    .map(
      ([label, value]) => `<tr>
        <td style="padding:8px 0;font-family:${FONT};font-size:14px;color:${BRAND.muted};" width="120">${label}</td>
        <td style="padding:8px 0;font-family:${FONT};font-size:14px;font-weight:700;color:${BRAND.text};">${value}</td>
      </tr>`,
    )
    .join("");

  const heading = isRider ? `Welcome aboard, ${name}!` : `Welcome to Parcelo, ${name}!`;
  const intro = isRider
    ? "Your rider account has been created successfully. Here's how you get from sign-up to your first delivery."
    : "Your account has been created successfully. Sending a parcel across the UK now takes a couple of minutes.";
  const cta = isRider
    ? { label: "Open rider dashboard", href: webUrl("/rider") }
    : { label: "Send your first parcel", href: webUrl("/ship-and-track") };

  const { html, images } = emailLayout({
    title: "Your Parcelo account is ready",
    preheader: intro,
    hero: "hero-welcome",
    heroAlt: "A green tick with confetti: your account is ready",
    kicker: eyebrow("&#10003;&nbsp;Account created", "green"),
    heading,
    body: `
      ${paragraph(intro)}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="pc-rise pc-d2" style="margin:0 0 26px;">
        <tr><td style="padding:14px 20px;border-radius:18px;background:${BRAND.tint};border:1px solid ${BRAND.line};">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${account}</table>
        </td></tr>
      </table>
      <p class="pc-rise pc-d2" style="margin:0 0 16px;font-family:${FONT};font-size:13px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:${BRAND.muted};">${
        isRider ? "Your next steps" : "How it works"
      }</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 10px;">${stepRows}</table>
      ${button(cta.label, cta.href)}`,
    reason: `You're getting this because a Parcelo account was created with ${user.email}.`,
  });

  return {
    to: user.email,
    subject: isRider
      ? "Welcome aboard! Your Parcelo rider account is ready"
      : "Welcome to Parcelo! Your account is ready",
    text: [
      `${isRider ? "Welcome aboard" : "Welcome to Parcelo"}, ${firstName(user.name)}!`,
      "",
      intro,
      "",
      ...steps.map(([, title, detail]) => `- ${title}: ${detail}`),
      "",
      `${cta.label}: ${cta.href}`,
      "",
      "The Parcelo team",
    ].join("\n"),
    html,
    images,
  };
}

/** Sent when someone tries to sign up with an email that already has an account. */
export function existingAccountEmail(email: string): Mail {
  const loginUrl = webUrl("/login");
  const resetUrl = webUrl(`/forgot-password?email=${encodeURIComponent(email)}`);
  const { html, images } = emailLayout({
    title: "You already have a Parcelo account",
    preheader: "Someone tried to sign up with this email. Log in instead.",
    kicker: eyebrow("Account check"),
    heading: "You already have an account",
    body: `
      ${paragraph("Someone tried to create a Parcelo account with this email, but you already have one. Log in instead:")}
      <div style="margin:0 0 26px;">${button("Log in", loginUrl)}</div>
      ${note(
        `Forgot your password? <a href="${resetUrl}" style="color:${BRAND.red};font-weight:700;">Reset it here</a>. If this wasn't you, you can ignore this email.`,
        "blue",
      )}`,
    reason: `You're getting this because someone used ${email} to sign up on Parcelo.`,
  });

  return {
    to: email,
    subject: "You already have a Parcelo account",
    text: `Someone tried to create a Parcelo account with this email, but you already have one.\n\nLog in: ${loginUrl}\nForgot your password? ${resetUrl}\n\nIf this wasn't you, you can ignore this email.`,
    html,
    images,
  };
}
