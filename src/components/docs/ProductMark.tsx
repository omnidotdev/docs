import { productLogoSrc } from "@/lib/catalog/productMark";
import { cn } from "@/lib/utils";

import type { CatalogProduct } from "@/lib/catalog/generated/catalog";

interface ProductMarkProps {
  /** Catalog product to draw the mark for. */
  product: Pick<CatalogProduct, "icon" | "logo">;
  /** Sizing classes, e.g. `size-4` (the emoji fallback also needs a text size). */
  className?: string;
}

/**
 * A product's mark: its logo when the catalog has one, its catalog emoji
 * otherwise. Decorative, since the product name always sits beside it.
 */
const ProductMark = ({ product, className }: ProductMarkProps) => {
  const src = productLogoSrc(product);

  if (src)
    return (
      <img
        src={src}
        alt=""
        aria-hidden
        loading="lazy"
        decoding="async"
        className={cn("shrink-0 object-contain", className)}
      />
    );

  if (!product.icon) return null;

  return (
    <span
      aria-hidden
      className={cn(
        "inline-grid shrink-0 place-items-center leading-none",
        className,
      )}
    >
      {product.icon}
    </span>
  );
};

export default ProductMark;
