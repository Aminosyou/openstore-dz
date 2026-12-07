import { createFileRoute } from "@tanstack/react-router";

import { SITE_URL } from "@/lib/site";
import { getSupabase } from "@/lib/supabase/client";

/**
 * GET /sitemap.xml
 *
 * Google needs a list of what exists before it can index any of it. The
 * storefront is one page per product and per category, and those links appear
 * only after the catalogue query resolves in the browser, so a crawler that
 * does not run JavaScript sees almost nothing. This route renders the whole
 * list as XML, server-side, and lets the CDN serve it.
 *
 * Draft and archived products never appear: the query is limited to published
 * rows, and RLS enforces the same rule for an anonymous caller.
 *
 * Every URL here is the one the server answers with 200, never a redirect: a
 * sitemap of 307s teaches Google nothing.
 */

const STATIC_PAGES = [
  { path: "/", changefreq: "daily", priority: "1.0" },
  { path: "/catalogue", changefreq: "daily", priority: "0.9" },
  { path: "/anime", changefreq: "weekly", priority: "0.8" },
  { path: "/streetwear", changefreq: "weekly", priority: "0.8" },
  { path: "/football", changefreq: "weekly", priority: "0.8" },
  { path: "/algeria-design", changefreq: "weekly", priority: "0.8" },
  { path: "/fitness", changefreq: "weekly", priority: "0.8" },
] as const;

type SitemapEntry = {
  loc: string;
  lastmod?: string | null;
  changefreq: string;
  priority: string;
};

const XML_ESCAPES: Record<string, string> = {
  "<": "&lt;",
  ">": "&gt;",
  "&": "&amp;",
  "'": "&apos;",
  '"': "&quot;",
};

function escapeXml(value: string): string {
  return value.replace(/[<>&'"]/g, (char) => XML_ESCAPES[char] ?? char);
}

function urlEntry(entry: SitemapEntry): string {
  const parts = [`<loc>${escapeXml(entry.loc)}</loc>`];
  if (entry.lastmod) parts.push(`<lastmod>${entry.lastmod}</lastmod>`);
  parts.push(`<changefreq>${entry.changefreq}</changefreq>`);
  parts.push(`<priority>${entry.priority}</priority>`);
  return `<url>${parts.join("")}</url>`;
}

/**
 * Products and categories, newest first.
 *
 * Both reads are public and independent, so they go together. The caps are
 * generous (Google ignores a sitemap past 50,000 URLs) and keep the response
 * small enough to build in one pass.
 */
async function dynamicEntries(): Promise<SitemapEntry[]> {
  const supabase = getSupabase();

  const [products, categories] = await Promise.all([
    supabase
      .from("products")
      .select("slug, updated_at")
      .eq("status", "published")
      .order("updated_at", { ascending: false })
      .limit(4500),
    supabase
      .from("categories")
      .select("slug, updated_at")
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .limit(500),
  ]);

  const entries: SitemapEntry[] = [];

  for (const row of products.data ?? []) {
    entries.push({
      loc: `${SITE_URL}/product/${row.slug}`,
      lastmod: row.updated_at,
      changefreq: "weekly",
      priority: "0.7",
    });
  }

  for (const row of categories.data ?? []) {
    entries.push({
      loc: `${SITE_URL}/category/${row.slug}`,
      lastmod: row.updated_at,
      changefreq: "weekly",
      priority: "0.6",
    });
  }

  return entries;
}

async function buildSitemap(): Promise<string> {
  // A database hiccup must not hand Google an empty sitemap, so a failed read
  // falls back to the static pages, which are always real.
  const dynamic = await dynamicEntries().catch(() => []);

  const entries: SitemapEntry[] = [
    ...STATIC_PAGES.map((page) => ({
      loc: `${SITE_URL}${page.path === "/" ? "" : page.path}`,
      changefreq: page.changefreq,
      priority: page.priority,
    })),
    ...dynamic,
  ];

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries.map(urlEntry),
    "</urlset>",
  ].join("\n");
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const xml = await buildSitemap();
        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml; charset=utf-8",
            // A crawl should never wait on Supabase: serve an hour-old copy and
            // refresh it in the background.
            "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
          },
        });
      },
    },
  },
});
