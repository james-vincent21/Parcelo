import nodemailer from "nodemailer";
import { env } from "../config/env";
import { logger } from "./logger";

const transport = nodemailer.createTransport({
  host: env.SMTP_HOST,
  port: env.SMTP_PORT,
  secure: env.SMTP_SECURE,
  auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
});

/** An image sent inside the email and shown with <img src="cid:…">. */
export type InlineImage = {
  cid: string;
  filename: string;
  content: Buffer;
  contentType: string;
};

export type Mail = {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Images the HTML shows. Sent with the email, so no image hosting is needed. */
  images?: InlineImage[];
};

export async function sendMail(mail: Mail): Promise<void> {
  const { images = [], ...message } = mail;
  await transport.sendMail({
    from: env.MAIL_FROM,
    ...message,
    attachments: images.map((image) => ({ ...image, contentDisposition: "inline" as const })),
  });
}

/**
 * Sends without making the request wait. Auth endpoints use this so the
 * response time doesn't reveal whether an email exists, and a slow mail
 * server doesn't slow down sign-up. Failures are logged, not thrown.
 */
export function sendMailInBackground(mail: Mail): void {
  sendMail(mail).catch((error: unknown) =>
    logger.error({ err: error, subject: mail.subject }, "Email failed to send"),
  );
}
