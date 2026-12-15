import { createSitemapHandler } from "@omnidotdev/providers/seo";
import { createFileRoute } from "@tanstack/react-router";

import app from "@/lib/config/app.config";
import source from "@/lib/source";

/**
 * XML sitemap of canonical documentation URLs.
 *
 * Emits one entry per served page from the content source, so only the
 * canonical `/products/*`, `/realms/*`, and ecosystem URLs are listed (legacy
 * URLs are handled by redirects, never surfaced here). Undeployed private
 * product pages are absent from a committed build, so they never appear.
 */
const sitemap = createSitemapHandler({
  origin: app.appUrl,
  paths: [
    ...new Set([
      // LLM- and agent-readable docs endpoints, advertised so crawlers find
      // them (the curated index and the full markdown dump)
      "/llms.txt",
      "/llms-full.txt",
      ...source
        .getPages()
        // mirrored product docs are canonical elsewhere; list them in the
        // owning product's sitemap, not here, to avoid duplicate URLs
        .filter((page) => !page.data.canonical)
        .map((page) => page.url),
    ]),
  ].sort(),
});

export const Route = createFileRoute("/sitemap.xml")({
  server: { handlers: { GET: ({ request }) => sitemap(request) } },
});
