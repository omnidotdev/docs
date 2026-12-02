import { Resvg } from "@resvg/resvg-js";
import { createFileRoute } from "@tanstack/react-router";
import satori from "satori";

import OgImage from "@/components/og/OgImage";
import { getOgCardProps } from "@/lib/og/cardProps";
import { OG_RENDERER_FINGERPRINT, ogCardVersion } from "@/lib/og/cardVersion";

/** Roboto font URL. */
const ROBOTO_URL =
  "https://github.com/googlefonts/roboto/raw/main/src/hinted/Roboto-Regular.ttf";

/** Cached font data. */
let fontCache: ArrayBuffer | null = null;

/** Fetch Roboto font for Satori (cached). */
const fetchFont = async (): Promise<ArrayBuffer> => {
  if (fontCache) return fontCache;

  const data = await fetch(ROBOTO_URL).then((r) => r.arrayBuffer());
  fontCache = data;

  return data;
};

// TODO: Add emoji support once Satori supports COLR font format.

/**
 * A request carrying the card's current content version never changes: any
 * change to the card gives it a new URL, so it can be cached for good
 */
const CACHE_VERSIONED = "public, max-age=31536000, immutable";

/**
 * An unversioned (or stale-version) URL keeps the same path when the card
 * changes, so it must not be immutable: cache for 1 day, allow revalidation
 */
const CACHE_UNVERSIONED = "public, max-age=86400, s-maxage=86400";

/**
 * OG image route handler.
 * Generates dynamic PNG images for OpenGraph previews.
 */
export const Route = createFileRoute("/og/$")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const path = params._splat ?? "";

        // Validate path ends with .png
        if (!path.endsWith(".png")) {
          return new Response("Not found", { status: 404 });
        }

        const props = getOgCardProps(path);

        try {
          const fontData = await fetchFont();

          const svg = await satori(<OgImage {...props} />, {
            width: 1200,
            height: 630,
            fonts: [
              {
                name: "Roboto",
                data: fontData,
                weight: 400,
                style: "normal",
              },
            ],
          });

          const resvg = new Resvg(svg, {
            fitTo: {
              mode: "width",
              value: 1200,
            },
            // Satori already vectorizes all text to paths, so resvg never needs
            // a font. Skipping the system-font scan cuts each render from ~10s
            // (resvg building a full OS font database) to ~30ms.
            font: { loadSystemFonts: false },
          });

          const pngData = resvg.render();
          const pngBuffer = pngData.asPng();

          return new Response(new Uint8Array(pngBuffer), {
            headers: {
              "Content-Type": "image/png",
              "Cache-Control":
                new URL(request.url).searchParams.get("v") ===
                ogCardVersion(props, OG_RENDERER_FINGERPRINT)
                  ? CACHE_VERSIONED
                  : CACHE_UNVERSIONED,
            },
          });
        } catch (error) {
          console.error("Error generating OG image for path:", path);
          console.error("Title:", props.title);
          console.error("Error:", error);

          return new Response("Error generating image", { status: 500 });
        }
      },
    },
  },
});
