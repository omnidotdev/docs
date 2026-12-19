/**
 * Tests for product marks: finding the product a docs page belongs to, picking
 * its logo URL, and dropping the title emoji the logo stands in for.
 */

import { createElement } from "react";
import { describe, expect, it } from "vitest";

import {
  productForUrl,
  productLogoSrc,
  stripLeadingIcon,
} from "../catalog/productMark";
import transformPageTree, { withProductLogo } from "../pageTreeTransform";

import type { Folder, Item, Root } from "fumadocs-core/page-tree";
import type {
  CatalogProduct,
  CatalogProductLogo,
} from "../catalog/generated/catalog";

const logo = (svg?: string): CatalogProductLogo => ({
  version: "abc123",
  svg,
  png: {
    "64": "p64.png",
    "128": "p128.png",
    "256": "p256.png",
    "512": "p512.png",
  },
  favicon: "favicon.ico",
  appleTouchIcon: "apple.png",
  pwa: { "192": "pwa192.png", "512": "pwa512.png" },
});

const catalog: CatalogProduct[] = [
  {
    id: "arbor",
    name: "Arbor",
    realm: "armory",
    icon: "🌲",
    logo: logo("arbor.svg"),
  },
  { id: "run", name: "Run", realm: "grid", icon: "🏃" },
];

/** Raw HTML a serialized Fumadocs node name carries */
const html = (name: unknown): unknown =>
  // biome-ignore lint/suspicious/noExplicitAny: reading a rendered element's props
  (name as any)?.props?.dangerouslySetInnerHTML?.__html;

describe("productForUrl", () => {
  it("matches a product's root page", () => {
    expect(productForUrl("/products/arbor", catalog)?.id).toBe("arbor");
    expect(productForUrl("/products/arbor/", catalog)?.id).toBe("arbor");
  });

  it("ignores sub-pages, other sections, and unknown products", () => {
    expect(productForUrl("/products/arbor/setup", catalog)).toBeUndefined();
    expect(productForUrl("/realms/armory", catalog)).toBeUndefined();
    expect(productForUrl("/products/nope", catalog)).toBeUndefined();
    expect(productForUrl(undefined, catalog)).toBeUndefined();
  });
});

describe("productLogoSrc", () => {
  it("prefers the vector mark", () => {
    expect(productLogoSrc({ logo: logo("mark.svg") })).toBe("mark.svg");
  });

  it("falls back to the 128px PNG for a raster logo", () => {
    expect(productLogoSrc({ logo: logo() })).toBe("p128.png");
  });

  it("is absent without a logo", () => {
    expect(productLogoSrc({})).toBeUndefined();
    expect(productLogoSrc(undefined)).toBeUndefined();
  });
});

describe("stripLeadingIcon", () => {
  it("drops a leading emoji", () => {
    expect(stripLeadingIcon("🌲 Arbor")).toBe("Arbor");
    expect(stripLeadingIcon("🗝️ Keystone (Coming soon)")).toBe(
      "Keystone (Coming soon)",
    );
  });

  it("drops flags and symbol marks", () => {
    expect(stripLeadingIcon("🇴 ODK")).toBe("ODK");
    expect(stripLeadingIcon("⊗ RDK")).toBe("RDK");
    expect(stripLeadingIcon("⎉ Omni Terminal")).toBe("Omni Terminal");
  });

  it("keeps a title without a leading icon", () => {
    expect(stripLeadingIcon("Facet")).toBe("Facet");
    expect(stripLeadingIcon("Omni CLI")).toBe("Omni CLI");
    expect(stripLeadingIcon("life.json")).toBe("life.json");
    expect(stripLeadingIcon("🌲")).toBe("🌲");
  });
});

describe("withProductLogo", () => {
  it("swaps a product page's emoji for its logo", () => {
    const node = withProductLogo({
      type: "page",
      name: createElement("span", {
        dangerouslySetInnerHTML: { __html: "🌲 Arbor" },
      }),
      url: "/products/arbor",
    } as Item);

    expect(node.icon).toBeDefined();
    expect(html(node.name)).toBe("Arbor");
  });

  it("swaps a product folder's emoji for its logo", () => {
    const node = withProductLogo({
      type: "folder",
      name: "🌲 Arbor",
      index: { type: "page", name: "🌲 Arbor", url: "/products/arbor" },
      children: [],
    } as Folder);

    expect(node.icon).toBeDefined();
    expect(node.name).toBe("Arbor");
  });

  it("leaves non-product pages alone", () => {
    const item = { type: "page", name: "🌍 Mission", url: "/mission" } as Item;

    expect(withProductLogo(item)).toBe(item);
  });
});

describe("transformPageTree product logos", () => {
  it("adds logos to product entries but not to their sub-pages", () => {
    const tree = transformPageTree({
      name: "Docs",
      children: [
        {
          type: "separator",
          name: createElement("span", {
            dangerouslySetInnerHTML: { __html: "Grid" },
          }),
        },
        {
          type: "folder",
          name: "📡 Thrivestream",
          index: {
            type: "page",
            name: "Introduction",
            url: "/products/thrivestream",
          },
          children: [
            {
              type: "page",
              name: "Introduction",
              url: "/products/thrivestream",
            },
            {
              type: "page",
              name: "Guests",
              url: "/products/thrivestream/guests",
            },
          ],
        },
      ],
    } as Root);

    const section = tree.children[0] as Folder;
    const folder = section.children[0] as Folder;

    // the live catalog gives thrivestream a logo, so its folder carries it
    expect(folder.icon).toBeDefined();
    expect(folder.name).toBe("Thrivestream");
    expect(folder.children.every((child) => child.icon === undefined)).toBe(
      true,
    );
  });
});
