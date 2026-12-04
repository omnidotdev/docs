/**
 * Tests for title emoji stripping. Share cards render with Roboto only, so any
 * emoji code point left in a title draws as an empty box on the card
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import stripEmojis, { stripEmojiOnly } from "../util/stripEmojis";

/** Code points that render as a box (or nothing) in the share-card font */
const UNRENDERABLE =
  /\p{Extended_Pictographic}|\p{Regional_Indicator}|\p{Emoji_Modifier}|\u{FE0E}|\u{FE0F}|\u{200D}|\u{20E3}|[\u{E0020}-\u{E007F}]/u;

const CONTENT_DIR = new URL("../../../content/docs", import.meta.url).pathname;

/** Every `.mdx` file under a directory */
const mdxFiles = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);

    if (statSync(path).isDirectory()) return mdxFiles(path);

    return path.endsWith(".mdx") ? [path] : [];
  });

/** A frontmatter field's raw value, unquoted */
const frontmatterField = (source: string, key: string): string | undefined =>
  source
    .match(/^---\n([\s\S]*?)\n---/)?.[1]
    ?.match(new RegExp(`^${key}:\\s*(.*)$`, "m"))?.[1]
    ?.replace(/^(["'])(.*)\1$/, "$2");

describe("stripEmojis", () => {
  it("strips an emoji together with its variation selector", () => {
    // 🕊️ is U+1F54A + U+FE0F; the selector alone draws a box
    expect(stripEmojis("🕊️ Herald")).toBe("Herald");
    expect(stripEmojis("🛠️ Armory Introduction")).toBe("Armory Introduction");
  });

  it("strips emoji from newer Unicode blocks", () => {
    expect(stripEmojis("🫂 Community Introduction")).toBe(
      "Community Introduction",
    );
    expect(stripEmojis("🫚 Taproot")).toBe("Taproot");
    expect(stripEmojis("🪎 Mimic")).toBe("Mimic");
  });

  it("strips ZWJ sequences, skin tones, flags, and keycaps", () => {
    expect(stripEmojis("👩🏽‍💻 Builders")).toBe("Builders");
    expect(stripEmojis("🇺🇸 Region")).toBe("Region");
    expect(stripEmojis("Step 1️⃣")).toBe("Step 1");
  });

  it("strips decorative symbol marks", () => {
    expect(stripEmojis("⊗ RDK")).toBe("RDK");
  });

  it("leaves plain titles untouched", () => {
    expect(stripEmojis("Getting Started")).toBe("Getting Started");
    expect(stripEmojis("Café & Co.")).toBe("Café & Co.");
  });
});

describe("stripEmojiOnly", () => {
  it("strips emoji but keeps meaningful symbols", () => {
    expect(stripEmojiOnly("Scale to ≥ 3 replicas 🚀")).toBe(
      "Scale to ≥ 3 replicas",
    );
  });
});

// Every docs page feeds its title into a share card and its `<title>`, so no
// page may leave an unrenderable code point behind after stripping
describe("docs page titles", () => {
  const pages = mdxFiles(CONTENT_DIR).map((path) => {
    const source = readFileSync(path, "utf8");

    return {
      page: path.slice(CONTENT_DIR.length + 1),
      title: frontmatterField(source, "title"),
      description: frontmatterField(source, "description"),
    };
  });

  it("finds the docs content", () => {
    expect(pages.length).toBeGreaterThan(100);
  });

  it("strip to text the share-card font can draw", () => {
    const broken = pages.flatMap(({ page, title, description }) => [
      ...(title && UNRENDERABLE.test(stripEmojis(title))
        ? [`${page} title`]
        : []),
      ...(description && UNRENDERABLE.test(stripEmojiOnly(description))
        ? [`${page} description`]
        : []),
    ]);

    expect(broken).toEqual([]);
  });
});
