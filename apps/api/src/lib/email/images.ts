import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { InlineImage } from "../mailer";
import { findApiDir } from "../paths";

/**
 * The images every Parcelo email can show, from apps/api/assets/email.
 * They travel inside the email (inline, by Content-ID), so they show in
 * Gmail, Outlook and Apple Mail without hosting them anywhere.
 *
 * The hero GIFs animate in Gmail, Apple Mail and most phone apps; Outlook on
 * Windows shows their first frame, which is drawn as a finished picture.
 */
const FILES = {
  logo: { filename: "parcelo-logo.png", contentType: "image/png" },
  mark: { filename: "parcelo-mark.png", contentType: "image/png" },
  "hero-code": { filename: "hero-code.gif", contentType: "image/gif" },
  "hero-welcome": { filename: "hero-welcome.gif", contentType: "image/gif" },
} as const;

export type EmailImage = keyof typeof FILES;

const cache = new Map<EmailImage, InlineImage>();

/** An image ready to attach; its `cid` is what the HTML uses as `src="cid:…"`. */
export function emailImage(name: EmailImage): InlineImage {
  let image = cache.get(name);
  if (!image) {
    const file = FILES[name];
    image = {
      cid: `${name}@parcelo`,
      filename: file.filename,
      contentType: file.contentType,
      content: readFileSync(join(findApiDir("assets", "email"), file.filename)),
    };
    cache.set(name, image);
  }
  return image;
}

/**
 * Loads every email image now. Called at start-up, so a missing file stops
 * the server straight away instead of quietly breaking every code email.
 */
export function loadEmailImages(): void {
  for (const name of Object.keys(FILES) as EmailImage[]) emailImage(name);
}
