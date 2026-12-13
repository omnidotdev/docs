/**
 * Closed-beta notices for product docs. Whether a product is still in its
 * closed beta comes from the catalog lifecycle, so a notice retires on the next
 * docs build after the product launches instead of going stale on the page.
 */

import { products } from "@/lib/catalog/generated/catalog";

import type { CatalogProduct } from "@/lib/catalog/generated/catalog";

export interface ClosedBetaNotice {
  /** Product display name. */
  name: string;
  /** Application URL (`<websiteUrl>/apply`). */
  applyUrl: string;
}

/**
 * The closed-beta notice for a product, or null once it has launched (any
 * status other than "coming_soon"), when it is unknown, or when it has no
 * website to apply on.
 * @param productId Catalog product id.
 * @param catalog Products to search, defaults to the vendored catalog.
 */
export const closedBetaNotice = (
  productId: string,
  catalog: Pick<
    CatalogProduct,
    "id" | "name" | "status" | "websiteUrl"
  >[] = products,
): ClosedBetaNotice | null => {
  const product = catalog.find((p) => p.id === productId);

  if (product?.status !== "coming_soon" || !product.websiteUrl) return null;

  return { name: product.name, applyUrl: `${product.websiteUrl}/apply` };
};
