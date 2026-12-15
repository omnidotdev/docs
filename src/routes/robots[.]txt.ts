import { createRobotsHandler } from "@omnidotdev/providers/seo";
import { createFileRoute } from "@tanstack/react-router";

import app from "@/lib/config/app.config";

/**
 * `/robots.txt`: every docs page is open to search engines and agents, found
 * through the sitemap on the same host. Names the LLM-readable endpoints too
 */
const robots = createRobotsHandler({
  comments: [
    app.name.long,
    "",
    "LLM- and agent-readable docs:",
    "  /llms.txt              curated index (table of contents)",
    "  /llms-full.txt         full documentation as one markdown file",
    "  /llms.mdx/docs/<path>  any single page as raw markdown",
  ],
  disallow: ["/api/"],
  sitemaps: ["/sitemap.xml"],
});

export const Route = createFileRoute("/robots.txt")({
  server: { handlers: { GET: robots } },
});
