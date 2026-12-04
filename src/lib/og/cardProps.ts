import { products } from "@/lib/catalog/generated/catalog";
import { PRODUCT_REALMS } from "@/lib/productRealms";
import source from "@/lib/source";
import capitalizeFirstLetter from "@/lib/util/capitalizeFirstLetter";
import stripEmojis, { stripEmojiOnly } from "@/lib/util/stripEmojis";
import realmsData from "../../../realms.json";

type Realm = (typeof realmsData.realms)[number];

/** Format a slug segment into a readable title. */
const formatSlugToTitle = (slug: string): string => {
  return slug
    .split("-")
    .map((word) => capitalizeFirstLetter({ str: word }))
    .join(" ");
};

/** Get realm by ID. */
const getRealmById = (id: string): Realm | undefined => {
  return realmsData.realms.find((r) => r.id === id);
};

/** Display name for a product id, from the public catalog. */
const getProductName = (id: string): string | undefined => {
  return products.find((product) => product.id === id)?.name;
};

/**
 * Share-card mark for a product id: its 512px transparent PNG render. The card
 * draws it as a 560px watermark (so smaller renders would blur) and as a 28px
 * footer mark; a raster keeps satori from parsing arbitrary SVG. The URL is
 * content-hashed, so it changes whenever the logo does
 */
const getProductLogo = (id: string): string | undefined => {
  return products.find((product) => product.id === id)?.logo?.png["512"];
};

interface OgMetadata {
  realm: Realm | null;
  title: string;
  description: string;
  /** Footer product label, when the page belongs to a product. */
  productName?: string;
  /** Product logo URL, when the page belongs to a product that has one. */
  productLogo?: string;
}

/**
 * Resolve the realm (and product, if any) a docs path belongs to.
 *
 * After the URL restructure, product pages live at /products/<id>/... and realm
 * hubs at /realms/<realm>, so the realm can no longer be read from the first
 * path segment. Product pages resolve their realm through the nav-derived
 * product -> realm map, falling back to the catalog realm for product pages
 * that exist but are not listed in the nav.
 */
const resolveRealmAndProduct = (
  segments: string[],
): { realm: Realm | null; productName?: string; productLogo?: string } => {
  if (segments[0] === "products" && segments[1]) {
    const id = segments[1];
    const realmId =
      PRODUCT_REALMS[id] ??
      products.find((product) => product.id === id)?.realm;

    return {
      realm: (realmId ? getRealmById(realmId) : undefined) ?? null,
      productName: getProductName(id) ?? formatSlugToTitle(id),
      productLogo: getProductLogo(id),
    };
  }

  if (segments[0] === "realms" && segments[1]) {
    return { realm: getRealmById(segments[1]) ?? null };
  }

  return { realm: null };
};

/** Resolve OG metadata from a path. */
const getOgMetadata = (path: string): OgMetadata => {
  // "products/fractal/object-storage.png" → ["products", "fractal", ...]
  const cleaned = path.replace(/\.png$/, "");
  const segments = cleaned.split("/").filter(Boolean);

  // Handle homepage (empty path or "index")
  if (
    segments.length === 0 ||
    (segments.length === 1 && segments[0] === "index")
  ) {
    return {
      realm: null,
      title: "Omni Docs",
      description: "Documentation for the Omni ecosystem",
    };
  }

  const { realm, productName, productLogo } = resolveRealmAndProduct(segments);
  const page = source.getPage(segments);

  return {
    realm,
    productName,
    productLogo,
    title: page?.data.title ?? formatSlugToTitle(segments.at(-1) ?? ""),
    description:
      page?.data.description ?? realm?.tagline ?? "Omni Documentation",
  };
};

/** Everything a page's share card draws: exactly the `OgImage` props */
export interface OgCardProps {
  title: string;
  description: string;
  realm: Realm | null;
  label?: string;
  /**
   * Product logo URL for the footer mark, in place of the realm icon. The
   * route fetches it into a data URI before rendering
   */
  logo?: string;
}

/**
 * Resolve a share card's props from its path (e.g. `products/fractal.png`)
 * @param path - Card path under `/og/`.
 */
export const getOgCardProps = (path: string): OgCardProps => {
  const { realm, title, description, productName, productLogo } =
    getOgMetadata(path);

  return {
    title: stripEmojis(title),
    description: stripEmojiOnly(description),
    realm,
    label: productName ? stripEmojis(productName) : undefined,
    logo: productLogo,
  };
};
