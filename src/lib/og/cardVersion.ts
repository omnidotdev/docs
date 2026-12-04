import { createHash } from "node:crypto";

import type { OgCardProps } from "./cardProps";

/**
 * Fingerprint of the share-card renderer (the `OgImage` layout and the render
 * route), inlined at build time by `vite.config.ts`. A design change therefore
 * changes every card's version, and so its URL, with nothing to bump by hand
 */
export const OG_RENDERER_FINGERPRINT =
  import.meta.env.OG_RENDERER_FINGERPRINT ?? "dev";

/**
 * Content version of a share card: a short hash of everything that decides
 * its pixels (its props and the renderer fingerprint). It goes in the card's
 * URL, so the URL changes exactly when the card does and link previews, which
 * cache by URL, pick up the change
 * @param props - The card's resolved props.
 * @param renderer - Fingerprint of the rendering code.
 */
export const ogCardVersion = (props: OgCardProps, renderer: string): string =>
  createHash("sha256")
    .update(
      JSON.stringify([
        renderer,
        props.title,
        props.description,
        props.realm,
        props.label ?? null,
        props.logo ?? null,
      ]),
    )
    .digest("hex")
    .slice(0, 12);
