/**
 * Generate the vendored product catalog the docs read from.
 *
 * The single source of truth is omni-api. This fetches its public catalog via
 * the shared `@omnidotdev/providers/catalog` client (already public-filtered
 * and normalized server-side) and writes a committed, typed
 * `src/lib/catalog/generated/catalog.ts`. The committed file is what the docs
 * build against, so a build without egress (CI, or an omni-api outage) still
 * ships the last good catalog; it re-runs on every build to keep it fresh.
 *
 * Two things are vendored: the fields the sidebar badges and product marks need
 * (name, status, releaseDate, emoji icon, logo kit) and, per product, its
 * pricing plans (tier, price, marketing features, platform fee) so pricing
 * tables in the docs render from the SSOT instead of hardcoded numbers. Plans come from a second query since the
 * providers client does not fetch them. Never hand-edit `catalog.ts`.
 */

import { resolve } from "node:path";

import { fetchPublicCatalog } from "@omnidotdev/providers/catalog";

import comparePlans from "../src/lib/catalog/comparePlans";

const outPath = resolve(
  import.meta.dir,
  "../src/lib/catalog/generated/catalog.ts",
);

const graphqlUrl =
  process.env.OMNI_API_GRAPHQL_URL ?? "https://api.omni.dev/graphql";

const catalog = await fetchPublicCatalog(
  process.env.OMNI_API_GRAPHQL_URL ? { url: graphqlUrl } : {},
).catch((error) => {
  // biome-ignore lint/suspicious/noConsole: build script output
  console.warn(
    `[catalog] could not reach omni-api (${error}); keeping committed generated.ts`,
  );
  return null;
});

// Keep the committed catalog when omni-api is unreachable, so a build without
// egress (or during an outage) still ships the last good catalog.
if (!catalog) process.exit(0);

// Plans are public (skipAuth) and filtered to public products server-side, but
// the providers client does not query them, so fetch them here keyed by slug.
// omni-api caps page sizes at 100 rows and prices each query by the rows it
// reads (rows x nested rows), so plans are read from the top-level list a page
// at a time; a nested products -> plans -> features query exceeds the cost
// limit and would leave every pricing table frozen on the committed catalog
const PLAN_PAGE_SIZE = 20;

const PLANS_QUERY = `query CatalogPlans($after: Cursor) {
  plans(first: ${PLAN_PAGE_SIZE}, after: $after) {
    pageInfo { hasNextPage endCursor }
    nodes {
      product { slug }
      name tier description monthlyPrice yearlyPrice
      planFeatures(first: 100) { nodes { kind featureKey value } }
    }
  }
}`;

interface RawPlanFeature {
  kind: string;
  featureKey: string;
  value: string;
}
interface RawPlan {
  name: string;
  tier: string;
  description?: string | null;
  monthlyPrice: number;
  yearlyPrice: number;
  planFeatures: { nodes: RawPlanFeature[] };
}
interface PlansPage {
  pageInfo: { hasNextPage: boolean; endCursor: string | null };
  nodes: (RawPlan & { product: { slug: string } | null })[];
}

/** Every plan, keyed by product slug, read a page at a time */
const fetchPlansBySlug = async (): Promise<Map<string, RawPlan[]>> => {
  const map = new Map<string, RawPlan[]>();
  let after: string | null = null;

  // Bounded so a cursor that never advances cannot loop forever
  for (let page = 0; page < 100; page++) {
    const res = await fetch(graphqlUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ query: PLANS_QUERY, variables: { after } }),
    });
    if (!res.ok)
      throw new Error(`omni-api ${graphqlUrl} returned ${res.status}`);

    const body = (await res.json()) as {
      data?: { plans: PlansPage };
      errors?: { message?: string }[];
    };
    if (body.errors || !body.data)
      throw new Error(
        `plans query returned errors: ${body.errors?.[0]?.message ?? "no data"}`,
      );

    for (const { product, ...plan } of body.data.plans.nodes) {
      if (!product) continue;
      map.set(product.slug, [...(map.get(product.slug) ?? []), plan]);
    }

    const { hasNextPage, endCursor } = body.data.plans.pageInfo;
    if (!hasNextPage) return map;
    after = endCursor;
  }

  throw new Error("plans query did not finish paging");
};

const plansBySlug = await fetchPlansBySlug().catch((error) => {
  // biome-ignore lint/suspicious/noConsole: build script output
  console.warn(
    `[catalog] could not fetch plans (${error}); keeping committed generated.ts`,
  );
  return null;
});

// Same rationale as above: without a full plans payload, keep the committed
// catalog rather than emitting products with their pricing stripped out.
if (!plansBySlug) process.exit(0);

/** Shape a product's raw plans into the vendored, display-ready form. */
const shapePlans = (slug: string) => {
  const raw = plansBySlug.get(slug);

  if (!raw?.length) return undefined;

  return [...raw].sort(comparePlans).map((plan) => {
    const feePlanFeature = plan.planFeatures.nodes.find(
      (f) => f.featureKey === "transaction_fee_bps",
    );

    return {
      tier: plan.tier,
      name: plan.name,
      description: plan.description ?? undefined,
      monthlyPrice: plan.monthlyPrice,
      yearlyPrice: plan.yearlyPrice,
      // Sorted for a deterministic vendored file: syncCatalog deletes and
      // reinserts plans on every catalog sync, so feature row order (and thus
      // the API's default ordering) is not stable across deploys.
      features: plan.planFeatures.nodes
        .filter((f) => f.kind === "marketing")
        .map((f) => f.value)
        .sort((a, b) => a.localeCompare(b)),
      transactionFeeBps: feePlanFeature
        ? Number(feePlanFeature.value)
        : undefined,
    };
  });
};

// Deterministic order so regenerations produce stable diffs.
const products = [...catalog.products]
  .sort((a, b) => a.id.localeCompare(b.id))
  .map((p) => ({
    id: p.id,
    name: p.name,
    realm: p.realm,
    icon: p.icon,
    // absolute, content-hashed URLs; absent until the product has a logo
    logo: p.logo,
    status: p.status,
    releaseDate: p.releaseDate,
    license: p.license,
    websiteUrl: p.websiteUrl,
    plans: shapePlans(p.id),
  }));

const j = (v: unknown) => JSON.stringify(v, null, 2);

const file = `/**
 * Omni product catalog, fetched from omni-api's public GraphQL surface.
 *
 * AUTO-GENERATED by scripts/generateCatalog.ts. Do not edit by hand.
 * Not linted or type-narrowed here; lives under generated/ which biome and
 * knip ignore. Refresh with \`bun run catalog:generate\`.
 */

/** A pricing plan (tier) for a product. Prices are in cents. */
export interface CatalogPlan {
  tier: string;
  name: string;
  description?: string;
  monthlyPrice: number;
  yearlyPrice: number;
  /** Marketing feature strings shown on pricing surfaces. */
  features: string[];
  /**
   * Platform take-rate in basis points applied per sale, when the product
   * charges one (100 = 1%). Absent for products without a transaction fee.
   */
  transactionFeeBps?: number;
}

/**
 * A product's generated logo kit. Every value is an absolute, content-hashed
 * URL (a changed logo gets new URLs), so the files are safe to cache forever.
 */
export interface CatalogProductLogo {
  /** Content hash of the logo master; changes whenever the logo changes. */
  version: string;
  /** Vector mark in the brand color (absent when the master is raster). */
  svg?: string;
  /** Single-color vector mark, when one exists. */
  mono?: string;
  /** White single-color vector mark for dark surfaces, when a mono mark exists. */
  monoWhite?: string;
  /** Transparent PNG renders of the mark, keyed by pixel size. */
  png: Record<"64" | "128" | "256" | "512", string>;
  /** Multi-size favicon (16, 32, 48). */
  favicon: string;
  /** 180px icon on a white tile for iOS home screens. */
  appleTouchIcon: string;
  /** PWA manifest icons, keyed by pixel size. */
  pwa: Record<"192" | "512", string>;
  /** Opaque 1024px native app icon: the mark on the \`adaptive.background\` tile. */
  appIcon?: string;
  /** Android adaptive icon layers, 1024px each. */
  adaptive?: { foreground: string; monochrome?: string; background: string };
}

export interface CatalogProduct {
  id: string;
  name: string;
  realm: string | null;
  /** Catalog emoji, the fallback mark for a product without a logo. */
  icon?: string;
  /** Logo kit. Absent until the product has a logo; fall back to \`icon\`. */
  logo?: CatalogProductLogo;
  /** Lifecycle status, e.g. "active" or "coming_soon". */
  status?: string;
  /** ISO release date. Absent means the product has not launched yet. */
  releaseDate?: string;
  /** SPDX license identifier, e.g. "Apache-2.0". */
  license?: string;
  /** Product website, e.g. "https://arbor.omni.dev". */
  websiteUrl?: string;
  /**
   * Pricing plans, ordered cheapest first with any $0 contact-sales tier last.
   * Absent for products without any.
   */
  plans?: CatalogPlan[];
}

export const products: CatalogProduct[] = ${j(products)};
`;

await Bun.write(outPath, file);

const planCount = products.filter((p) => p.plans?.length).length;

// biome-ignore lint/suspicious/noConsole: build script output
console.info(
  `[catalog] Wrote ${products.length} products (${planCount} with plans)`,
);
