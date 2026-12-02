import {
  createFileRoute,
  notFound,
  redirect,
  useLocation,
} from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { useFumadocsLoader } from "fumadocs-core/source/client";
import { DocsLayout } from "fumadocs-ui/layouts/docs";
import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
} from "fumadocs-ui/layouts/docs/page";
import defaultMdxComponents from "fumadocs-ui/mdx";
import { ChevronsDownUp, ChevronsUpDown } from "lucide-react";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import browserCollections from "fumadocs-mdx:collections/browser";
import { ProductMark, RealmTOC } from "@/components/docs";
import {
  RotatingBanner,
  SidebarDrawerReveal,
  SidebarFolder,
  SidebarItem,
  SidebarSection,
  SidebarSeparator,
} from "@/components/layout";
import { LLMCopyButton, ViewOptions } from "@/components/llm";
import {
  productForUrl,
  productLogoSrc,
  stripLeadingIcon,
} from "@/lib/catalog/productMark";
import { app } from "@/lib/config";
import { useSidebarEscClose } from "@/lib/hooks/useSidebarEscClose";
import { useSidebarScrollPersistence } from "@/lib/hooks/useSidebarScrollPersistence";
import baseLayoutOptions from "@/lib/layout.base";
import { getOgCardProps } from "@/lib/og/cardProps";
import { OG_RENDERER_FINGERPRINT, ogCardVersion } from "@/lib/og/cardVersion";
import transformPageTree, {
  getSectionIdForPath,
} from "@/lib/pageTreeTransform";
import { resolveRedirect } from "@/lib/resolveRedirect";
import { getRealmByPath, getRealmIds } from "@/lib/sections";
import source from "@/lib/source";
import seo from "@/lib/util/seo";
import getCatalogBadges from "@/server/functions/catalogBadges";

const GITHUB_REPO_URL = "https://github.com/omnidotdev/docs";
const GITHUB_BRANCH = "master";
const CONTENT_PATH = "content/docs";

/**
 * Determine which section contains the current page.
 * @param pathname Current pathname.
 * @returns Section name, if found.
 */
const getSectionFromPath = (pathname: string): string => {
  const section = getRealmByPath(pathname);

  return section?.id ?? "welcome";
};

/**
 * Splat page.
 */
const Page = () => {
  const { data, badges } = Route.useLoaderData();
  const { pageTree } = useFumadocsLoader(data);
  const patchedTree = useMemo(() => transformPageTree(pageTree), [pageTree]);

  // Persist sidebar scroll position and keep the active item in view
  useSidebarScrollPersistence();
  // Close sidebar drawer on ESC key
  useSidebarEscClose();

  const Content = clientLoader.getComponent(data.path);

  const { pathname } = useLocation();

  // Resolve the section from the page tree so it matches what the sidebar
  // renders, falling back to the path-based lookup for pages outside the tree
  const activeSection = useMemo(
    () =>
      getSectionIdForPath(patchedTree, pathname) ??
      getSectionFromPath(pathname),
    [patchedTree, pathname],
  );

  // Track which sections are open (supports multiple)
  const openSectionsRef = useRef<Set<string>>(new Set([activeSection]));
  const [, forceUpdate] = useState({});

  const allSectionIds = useMemo(() => getRealmIds(), []);

  // Ensure the active section is open when navigating
  useEffect(() => {
    if (!openSectionsRef.current.has(activeSection)) {
      openSectionsRef.current.add(activeSection);
      forceUpdate({});
    }
  }, [activeSection]);

  const handleSectionToggle = useCallback(
    (sectionId: string, newOpen: boolean) => {
      if (newOpen) {
        openSectionsRef.current.add(sectionId);
      } else {
        openSectionsRef.current.delete(sectionId);
      }
      forceUpdate({});
    },
    [],
  );

  const handleExpandAll = useCallback(() => {
    openSectionsRef.current = new Set(allSectionIds);
    forceUpdate({});
  }, [allSectionIds]);

  const handleCollapseAll = useCallback(() => {
    openSectionsRef.current = new Set();
    forceUpdate({});
  }, []);

  const memoizedBaseOptions = useMemo(() => baseLayoutOptions(), []);

  return (
    <>
      <RotatingBanner />

      <DocsLayout
        {...memoizedBaseOptions}
        tree={patchedTree}
        sidebar={{
          banner: (
            <div className="text-xs">
              <div className="mb-1.5 -ml-1.5 flex gap-1">
                <button
                  type="button"
                  onClick={handleExpandAll}
                  className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-2xs text-fd-muted-foreground transition-colors hover:bg-fd-accent hover:text-fd-accent-foreground"
                >
                  <ChevronsUpDown className="h-3 w-3" />
                  Expand all
                </button>

                <button
                  type="button"
                  onClick={handleCollapseAll}
                  className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-2xs text-fd-muted-foreground transition-colors hover:bg-fd-accent hover:text-fd-accent-foreground"
                >
                  <ChevronsDownUp className="h-3 w-3" />
                  Collapse all
                </button>
              </div>

              <hr />
            </div>
          ),
          footer: (
            <div className="mt-3 flex justify-end gap-2 text-2xs text-fd-accent-foreground/80">
              <a
                href={app.legal.privacyPolicy}
                target="_blank"
                rel="noopener noreferrer"
              >
                Privacy Policy
              </a>

              <a
                href={app.legal.termsOfService}
                target="_blank"
                rel="noopener noreferrer"
              >
                Terms of Service
              </a>
            </div>
          ),
          components: {
            Separator: ({ item }) => <SidebarSeparator item={item} />,
            Folder: ({ item, children }) => {
              // check if this is a virtual section folder created by the transform
              if ("virtualSection" in item && item.virtualSection) {
                const virtualItem =
                  item as import("@/lib/pageTreeTransform").VirtualFolder;

                const isOpen = openSectionsRef.current.has(
                  virtualItem.sectionId,
                );

                return (
                  <SidebarSection
                    item={virtualItem}
                    sectionId={virtualItem.sectionId}
                    isOpen={isOpen}
                    onToggle={(newOpen) =>
                      handleSectionToggle(virtualItem.sectionId, newOpen)
                    }
                    originalSeparator={virtualItem.originalSeparator}
                  >
                    {children}
                  </SidebarSection>
                );
              }

              // regular folder behavior (these don't participate in accordion behavior)
              return (
                <SidebarFolder item={item} badges={badges}>
                  {children}
                </SidebarFolder>
              );
            },
            Item: ({ item }) => (
              <SidebarItem item={item} pathname={pathname} badges={badges} />
            ),
          },
        }}
      >
        {/* Inside the layout so it can read the mobile drawer's open state */}
        <SidebarDrawerReveal />

        {/* The MDX renderer suspends on initial load (its client preload cache
            is populated server-side, so it is empty in the browser). Without a
            boundary that suspension bubbles up and React blanks the whole tree
            while the chunk loads (a white flash). A boundary lets React 19 keep
            the server-rendered content in place while it hydrates. */}
        <Suspense fallback={null}>
          <Content />
        </Suspense>
      </DocsLayout>
    </>
  );
};

/**
 * Splat route.
 */
export const Route = createFileRoute("/$")({
  component: Page,
  // redirect legacy documentation URLs to their canonical targets before load
  // use `href` + `reloadDocument` so TanStack emits a real full-document 301
  // with a Location header, which crawlers and external inbound links follow
  beforeLoad: ({ location }) => {
    const redirectTarget = resolveRedirect(location.pathname);
    if (redirectTarget)
      throw redirect({
        href: redirectTarget,
        statusCode: 301,
        reloadDocument: true,
      });
  },
  loader: async ({ params }) => {
    const slugs = params._splat?.split("/") ?? [];

    const [data, badges] = await Promise.all([
      serverLoader({ data: slugs }),
      getCatalogBadges(),
    ]);

    await clientLoader.preload(data.path);

    return { data, slugs, badges };
  },
  head: ({ loaderData }) => {
    const { slugs, data } = loaderData ?? {};
    const slug = slugs?.length ? slugs.join("/") : undefined;

    const base = app.appUrl.replace(/\/+$/, "");
    // a mirrored page's canonical points home to the product's own docs domain;
    // otherwise this page here is canonical
    const canonical = data?.canonical ?? (slug ? `${base}/${slug}` : base);

    return {
      meta: seo({
        title: data?.title,
        description: data?.description,
        url: canonical,
        slug,
        ogVersion: data?.ogVersion,
      }),
      links: [{ rel: "canonical", href: canonical }],
    };
  },
});

const serverLoader = createServerFn({ method: "GET" })
  .inputValidator((slugs: string[]) => slugs)
  .handler(async ({ data: slugs }) => {
    const page = source.getPage(slugs);

    if (!page) throw notFound();

    return {
      path: page.path,
      title: page.data.title,
      description: page.data.description,
      // mirrored product docs carry a canonical pointing at the product's own
      // docs domain; absent for first-party pages
      canonical: page.data.canonical ?? null,
      // the share card's content version, for its `og:image` URL (the same
      // path `seo` builds: the slug, or "index" for the homepage)
      ogVersion: ogCardVersion(
        getOgCardProps(`${slugs.filter(Boolean).join("/") || "index"}.png`),
        OG_RENDERER_FINGERPRINT,
      ),
      pageTree: await source.serializePageTree(source.getPageTree()),
    };
  });

const clientLoader = browserCollections.docs.createClientLoader<
  Record<string, never>
>({
  component: ({ toc, frontmatter, default: MDX }) => {
    // Read the path from the router so it matches on server and client. Reading
    // `window` here rendered "index" on the server but the real path on the
    // client, a hydration mismatch that makes React throw away the SSR DOM and
    // re-render it (the white flash on load)
    const { pathname } = useLocation();
    const path = pathname.slice(1) || "index";
    const markdownUrl = `/${path}.mdx`;
    // mirrored product docs link "view source" to the upstream file in the
    // product's own repo; first-party pages link to this repo
    const githubUrl =
      frontmatter.sourceUrl ??
      `${GITHUB_REPO_URL}/blob/${GITHUB_BRANCH}/${CONTENT_PATH}/${path}.mdx`;

    // a product's own page leads with its logo in place of the title emoji
    const product = productForUrl(pathname);
    const hasLogo = !!productLogoSrc(product);

    return (
      <DocsPage toc={toc}>
        <DocsTitle>
          {product && hasLogo ? (
            <span className="flex items-center gap-3">
              <ProductMark product={product} className="size-9" />
              {stripLeadingIcon(frontmatter.title)}
            </span>
          ) : (
            frontmatter.title
          )}
        </DocsTitle>

        <DocsDescription>{frontmatter.description}</DocsDescription>

        <div className="flex flex-row items-center gap-2 border-b pb-4">
          <LLMCopyButton markdownUrl={markdownUrl} />
          <ViewOptions markdownUrl={markdownUrl} githubUrl={githubUrl} />
        </div>

        <DocsBody>
          <MDX components={{ ...defaultMdxComponents, RealmTOC }} />
        </DocsBody>
      </DocsPage>
    );
  },
});
