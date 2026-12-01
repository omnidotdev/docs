/**
 * Sidebar status badges ("New", "Coming soon"), derived from the omni-api
 * catalog (SSOT) with the shared `productLifecycleBadge` rule, so the docs
 * badge products the same way as every other surface. Pure so the same rules
 * apply to the live catalog fetched at request time and to the vendored
 * snapshot it falls back to.
 */

import { productLifecycleBadge } from "@omnidotdev/providers/catalog";

/** The catalog fields the badges depend on. */
export interface BadgeSourceProduct {
  name: string;
  status?: string;
  releaseDate?: string;
}

export interface ProductBadges {
  /** Display names badged "New". */
  newProducts: string[];
  /** Display names badged "Coming soon". */
  comingSoonProducts: string[];
}

// Escape hatch to badge a product "coming soon" in the docs sidebar even when
// the catalog does not mark it so (docs-only, does not touch the SSOT or the
// website). Add a name here only for a product the catalog does not yet reflect
const DOCS_COMING_SOON_OVERRIDES: string[] = [];

/**
 * Derive the badge lists from catalog products. A product is either "coming
 * soon" or "new", never both: a coming-soon product has not launched, so it can
 * never also badge "New" even if it carries a recent release date.
 */
export const deriveBadges = (
  products: BadgeSourceProduct[],
  now: number = Date.now(),
): ProductBadges => {
  const comingSoonProducts = [
    ...products
      .filter(
        (product) => productLifecycleBadge(product, now) === "coming_soon",
      )
      .map((product) => product.name),
    ...DOCS_COMING_SOON_OVERRIDES,
  ];

  const newProducts = products
    .filter(
      (product) =>
        !comingSoonProducts.includes(product.name) &&
        productLifecycleBadge(product, now) === "new",
    )
    .map((product) => product.name);

  return { newProducts, comingSoonProducts };
};

const escapeRegExp = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Whether a sidebar label names one of the given products. Matches the whole
 * name only, so a product never lends its badge to another product whose name
 * merely contains it ("Run" must not badge "Runa"). Labels may carry an emoji
 * or markup around the name, so this is a whole-word match, not equality.
 */
export const labelNamesProduct = (label: string, names: string[]) =>
  names.some((name) =>
    new RegExp(
      `(?<![\\p{L}\\p{N}])${escapeRegExp(name)}(?![\\p{L}\\p{N}])`,
      "u",
    ).test(label),
  );

/** The display text of a Fumadocs sidebar node, whatever shape its name has. */
export const sidebarLabel = (item: {
  // biome-ignore lint/suspicious/noExplicitAny: Fumadocs node names are a string or a rendered element
  name?: any;
}): string =>
  item.name?.props?.dangerouslySetInnerHTML?.__html ??
  (typeof item.name === "string" ? item.name : "");
