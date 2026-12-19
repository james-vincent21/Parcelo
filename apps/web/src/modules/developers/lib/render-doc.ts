import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cacheLife } from "next/cache";
import { Marked, type Tokens } from "marked";

/** One numbered section of the reference, for the "On this page" list. */
export interface DocSection {
  id: string;
  number: string;
  title: string;
}

export interface PartnerDoc {
  /** The lead paragraph, shown in the page hero instead of the article. */
  lead: string;
  sections: DocSection[];
  /** The article, as HTML. Our own Markdown, so it needs no sanitising. */
  html: string;
}

/** The reference lives in Markdown so it reads well on GitHub too. */
const SOURCE = join(process.cwd(), "src/modules/developers/content/partner-api.md");

/** GitHub's heading ids, so links like #7-webhooks work on both. */
const slugify = (text: string) =>
  text
    .toLowerCase()
    .trim()
    .replace(/[^\w\- ]+/g, "")
    .replace(/ /g, "-");

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Reads and renders the Partner API reference. Cached for good: it changes
 * only with a deploy, which builds the page again.
 */
export async function loadPartnerDoc(): Promise<PartnerDoc> {
  "use cache";
  cacheLife("max");

  const markdown = await readFile(SOURCE, "utf8");
  const sections: DocSection[] = [];
  const seen = new Map<string, number>();
  const uniqueId = (text: string) => {
    const base = slugify(text);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count ? `${base}-${count}` : base;
  };

  const marked = new Marked({
    gfm: true,
    renderer: {
      heading({ tokens, depth, text }: Tokens.Heading) {
        const id = uniqueId(text);
        const inner = this.parser.parseInline(tokens);
        const anchor = `<a class="anchor" href="#${id}" aria-label="Link to this section">#</a>`;
        // "7. Webhooks": the number becomes a chip, the title stays plain.
        const numbered = depth === 2 ? /^(\d+)\.\s+(.*)$/.exec(text) : null;
        if (numbered) {
          const [, number, title] = numbered;
          sections.push({ id, number, title });
          const label = inner.replace(/^\d+\.\s+/, "");
          return `<h2 id="${id}"><span class="num" aria-hidden="true">${number}</span>${label}${anchor}</h2>\n`;
        }
        return `<h${depth} id="${id}">${inner}${anchor}</h${depth}>\n`;
      },
      code({ text, lang }: Tokens.Code) {
        const language = (lang ?? "").split(/\s/)[0];
        const label = language ? escapeHtml(language) : "text";
        return (
          `<figure class="code"><figcaption><span>${label}</span>` +
          `<button type="button" data-copy>Copy</button></figcaption>` +
          `<pre><code>${escapeHtml(text)}</code></pre></figure>\n`
        );
      },
      link({ href, title, tokens }: Tokens.Link) {
        const inner = this.parser.parseInline(tokens);
        const external = /^https?:\/\//.test(href) && !href.startsWith("https://www.parcelo.uk");
        const attrs = [
          `href="${escapeHtml(href)}"`,
          title ? `title="${escapeHtml(title)}"` : "",
          external ? 'target="_blank" rel="noreferrer"' : "",
        ];
        return `<a ${attrs.filter(Boolean).join(" ")}>${inner}</a>`;
      },
    },
  });

  // The title and lead paragraph go in the hero; the article starts after them.
  const tokens = marked.lexer(markdown);
  const titleAt = tokens.findIndex((t) => t.type === "heading" && t.depth === 1);
  const leadAt = tokens.findIndex((t, i) => i > titleAt && t.type === "paragraph");
  const lead = leadAt >= 0 ? (tokens[leadAt] as Tokens.Paragraph).text : "";
  const body = tokens.filter((_, i) => i !== titleAt && i !== leadAt);
  // Keep the reference links (if any) that lexer() collected.
  const rest = Object.assign(body, { links: tokens.links });

  const html = marked
    .parser(rest)
    // Wide tables scroll inside their own box instead of widening the page.
    .replace(/<table>/g, '<div class="scroll"><table>')
    .replace(/<\/table>/g, "</table></div>");

  return { lead, sections, html };
}
