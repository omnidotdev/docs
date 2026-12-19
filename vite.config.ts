import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { nitroV2Plugin } from "@tanstack/nitro-v2-vite-plugin";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import react from "@vitejs/plugin-react";
import mdx from "fumadocs-mdx/vite";
import { defineConfig } from "vite";
import tsConfigPaths from "vite-tsconfig-paths";

// import mkcert from "vite-plugin-mkcert";

import * as mdxConfig from "./source.config";

/**
 * Short sha256 of source files, so a share card's URL changes whenever the
 * code that draws it does (see `src/lib/og/cardVersion.ts`)
 */
const fingerprint = (...paths: string[]) =>
  paths
    .reduce(
      (hash, path) => hash.update(readFileSync(new URL(path, import.meta.url))),
      createHash("sha256"),
    )
    .digest("hex")
    .slice(0, 12);

/**
 * Vite configuration.
 * @see https://vite.dev/config
 */
const viteConfig = defineConfig({
  define: {
    "import.meta.env.OG_RENDERER_FINGERPRINT": JSON.stringify(
      fingerprint(
        "./src/components/og/OgImage.tsx",
        "./src/routes/og/$.tsx",
        "./src/assets/og/fonts/Roboto-Regular.ttf",
      ),
    ),
  },
  server: {
    port: 3000,
    host: "0.0.0.0",
  },
  resolve: {
    // Explicit alias in addition to vite-tsconfig-paths: the tsconfig-paths
    // plugin does not resolve "@/" imports inside compiled MDX under the SSR
    // module runner, so aliased imports in content files fail to load
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  ssr: {
    // lucide-react ships no `exports` map, so when externalized the SSR
    // runtime resolves it to its CJS entry, which nitro does not trace into
    // .output/server/node_modules (only dist/esm is shipped), crashing the
    // server on boot. Bundling it into the SSR build avoids the runtime
    // resolution entirely.
    noExternal: ["@omnidotdev/garden", "lucide-react"],
    // Native modules must be externalized for SSR
    external: ["@resvg/resvg-js"],
  },
  optimizeDeps: {
    include: ["@omnidotdev/garden", "@xyflow/react", "react", "react-dom"],
    // Exclude native modules from optimization
    exclude: ["@resvg/resvg-js"],
  },
  plugins: [
    devtools(),
    // TODO enable, dev breaks
    // mkcert(),
    mdx(mdxConfig),
    tailwindcss(),
    tsConfigPaths({
      projects: ["./tsconfig.json"],
    }),
    tanstackStart({
      prerender: {
        // TODO enable, build breaks
        // enabled: true,
      },
    }),
    react(),
    // see https://tanstack.com/start/latest/docs/framework/react/guide/hosting for hosting config
    // Force node-server preset so the build output runs on Node, not Bun
    // Fleet standard: the nitro v2 vite plugin. Nitro v3 (nitro/vite) is still an
    // untested alpha whose dev server strips the content-type header off server
    // function responses, which breaks all client-side navigation in dev
    // No server source maps: the server bundle carries every page in one
    // ~19 MB chunk, and mapping it pushed the build past its 9.5 GiB memory
    nitroV2Plugin({ preset: "node-server", sourceMap: false }),
  ],
});

export default viteConfig;
