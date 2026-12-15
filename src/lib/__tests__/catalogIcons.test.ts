/**
 * A product's emoji comes from one place, the Omni catalog (omni-api), which
 * the docs vendor into `src/lib/catalog/generated/catalog.ts` on every build.
 * A product page whose title opens with an emoji must open with the
 * catalog's, so the docs never show a product under an old icon (Harmony's
 * page kept its notes after the catalog gave it the butterfly). Mirrored
 * pages are fixed upstream, in the product's own docs repo
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { products } from "../catalog/generated/catalog";

const PRODUCTS_DIR = resolve(__dirname, "../../../content/docs/products");

/** Compare emoji ignoring the variation selector some editors add or drop */
const bare = (emoji: string) => emoji.replace(/️/g, "");

/** A title's leading emoji, when it opens with one */
const leadingEmoji = (title: string) => {
  const first = title.split(" ")[0] ?? "";

  return first && !/^[\p{L}\p{N}(]/u.test(first) ? first : undefined;
};

/**
 * A page's frontmatter title. Double-quoted YAML may spell the emoji as an
 * escape (`"\u2389 Omni Terminal"`), so read those the way YAML does
 */
const frontmatterTitle = (source: string) => {
  const raw = source.match(/^title:\s*(.+?)\s*$/m)?.[1] ?? "";

  if (raw.startsWith('"')) return JSON.parse(raw) as string;

  return raw.replace(/^'(.*)'$/, "$1");
};

/** Each product's landing page: `<id>.mdx` or `<id>/index.mdx` */
const productPages = () =>
  readdirSync(PRODUCTS_DIR).flatMap((entry) => {
    const path = join(PRODUCTS_DIR, entry);

    if (statSync(path).isDirectory()) {
      const index = join(path, "index.mdx");

      try {
        return [{ id: entry, source: readFileSync(index, "utf8") }];
      } catch {
        return [];
      }
    }

    return entry.endsWith(".mdx") && entry !== "index.mdx"
      ? [{ id: entry.slice(0, -4), source: readFileSync(path, "utf8") }]
      : [];
  });

describe("product page icons", () => {
  it("opens every product page title with the catalog's emoji", () => {
    const icons = new Map(products.map((p) => [p.id, p.icon]));

    const drift = productPages().flatMap(({ id, source }) => {
      const emoji = leadingEmoji(frontmatterTitle(source));
      const icon = icons.get(id);

      return emoji && icon && bare(emoji) !== bare(icon)
        ? [`${id}: title opens with ${emoji}, catalog icon is ${icon}`]
        : [];
    });

    expect(drift).toEqual([]);
  });
});
