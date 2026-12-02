/**
 * Share-card font: Roboto Regular, vendored in `src/assets/og/fonts` and
 * inlined into the server bundle at build time (Vite `?inline`). A card never
 * fetches a font while rendering, so its pixels change only when this file
 * does, and the renderer fingerprint hashes it so that change also changes
 * every card's `?v=`
 */

import robotoRegular from "../../assets/og/fonts/Roboto-Regular.ttf?inline";

let fontCache: ArrayBuffer | null = null;

/**
 * Roboto Regular bytes for satori, decoded once per server process
 */
export const getOgFont = (): ArrayBuffer => {
  if (fontCache) return fontCache;

  const bytes = Buffer.from(
    robotoRegular.slice(robotoRegular.indexOf(",") + 1),
    "base64",
  );
  fontCache = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;

  return fontCache;
};
