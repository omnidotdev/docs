/**
 * Product marks: a product's real logo where the catalog has one, its catalog
 * emoji otherwise. Product pages carry the emoji in their titles ("🌲 Arbor"),
 * so these helpers find the product a page belongs to and split that leading
 * emoji off so a logo can stand in for it.
 */

import { products } from "@/lib/catalog/generated/catalog";

import type { CatalogProduct } from "@/lib/catalog/generated/catalog";

/** Matches a product's root docs URL, e.g. "/products/arbor" */
const PRODUCT_ROOT_URL = /^\/products\/([^/]+)\/?$/;

/** Whether a string carries a letter or a digit, i.e. is a word, not a symbol */
const HAS_WORD_CHAR = /[\p{L}\p{N}]/u;

/**
 * The catalog product whose root docs page lives at a URL. Sub-pages
 * ("/products/arbor/setup") are not the product itself, so they match nothing.
 * @param url Page URL or pathname.
 * @param catalog Products to search, defaults to the vendored catalog.
 */
export const productForUrl = (
  url: string | undefined,
  catalog: CatalogProduct[] = products,
): CatalogProduct | undefined => {
  const id = url?.match(PRODUCT_ROOT_URL)?.[1];

  if (!id) return undefined;

  return catalog.find((product) => product.id === id);
};

/**
 * Display URL for a product's logo: the vector mark when there is one, else a
 * PNG render. Absent when the product has no logo yet.
 * @param product Catalog product.
 */
export const productLogoSrc = (
  product: Pick<CatalogProduct, "logo"> | undefined,
): string | undefined => product?.logo?.svg ?? product?.logo?.png["128"];

/**
 * Drop a leading icon from a title ("🌲 Arbor" to "Arbor"). The icon is the
 * first space-separated token when it holds no letters or digits, which covers
 * emoji, flags, and symbol marks ("⊗ RDK") without needing the exact emoji, so
 * a title whose emoji drifted from the catalog's still loses it. A title with
 * no leading icon comes back unchanged.
 * @param title Page or sidebar title.
 */
export const stripLeadingIcon = (title: string): string => {
  const match = title.match(/^\s*(\S+)\s+(.+)$/s);

  if (!match?.[1] || !match[2] || HAS_WORD_CHAR.test(match[1])) return title;

  return match[2];
};
