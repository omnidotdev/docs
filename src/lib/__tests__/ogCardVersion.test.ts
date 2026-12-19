/**
 * Tests for share-card versions: the `?v=` on a card URL must change exactly
 * when the card's pixels can, so link previews (which cache by URL) refresh
 */

import { describe, expect, it } from "vitest";

import { ogCardVersion } from "../og/cardVersion";

import type { OgCardProps } from "../og/cardProps";

const props: OgCardProps = {
  title: "Fractal",
  description: "Deploy apps",
  realm: null,
  label: "Fractal",
};

describe("ogCardVersion", () => {
  it("is a stable 12-char hex hash for the same inputs", () => {
    expect(ogCardVersion(props, "r1")).toMatch(/^[0-9a-f]{12}$/);
    expect(ogCardVersion({ ...props }, "r1")).toBe(ogCardVersion(props, "r1"));
  });

  it("changes when the card text changes", () => {
    expect(ogCardVersion({ ...props, title: "Fractal CLI" }, "r1")).not.toBe(
      ogCardVersion(props, "r1"),
    );
    expect(ogCardVersion({ ...props, label: undefined }, "r1")).not.toBe(
      ogCardVersion(props, "r1"),
    );
  });

  it("changes when the product logo changes", () => {
    const withLogo = { ...props, logo: "https://cdn.test/logos/a1/mark.png" };

    expect(ogCardVersion(withLogo, "r1")).not.toBe(ogCardVersion(props, "r1"));
    expect(
      ogCardVersion(
        { ...withLogo, logo: "https://cdn.test/logos/b2/mark.png" },
        "r1",
      ),
    ).not.toBe(ogCardVersion(withLogo, "r1"));
  });

  it("changes when the renderer changes", () => {
    expect(ogCardVersion(props, "r2")).not.toBe(ogCardVersion(props, "r1"));
  });
});
