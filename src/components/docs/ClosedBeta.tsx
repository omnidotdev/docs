import { Callout } from "fumadocs-ui/components/callout";

import { closedBetaNotice } from "@/lib/catalog/closedBeta";

interface ClosedBetaProps {
  /** Catalog product id, e.g. "arbor". */
  productId: string;
}

/**
 * Closed-beta notice with the product's apply link. Renders only while the
 * catalog lists the product as coming soon, so it disappears on its own once
 * the product launches. Use it instead of a hand-written beta callout.
 */
const ClosedBeta = ({ productId }: ClosedBetaProps) => {
  const notice = closedBetaNotice(productId);

  if (!notice) return null;

  return (
    <Callout type="warn">
      {notice.name} is in a closed beta.{" "}
      <a href={notice.applyUrl} className="font-semibold">
        Apply for the closed beta
      </a>{" "}
      to get early access.
    </Callout>
  );
};

export default ClosedBeta;
