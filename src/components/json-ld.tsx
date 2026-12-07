import { useRouterState } from "@tanstack/react-router";

import type { JsonLdNode } from "@/lib/structured-data";
import { organizationSchema, websiteSchema } from "@/lib/structured-data";
import { useStoreSettings } from "@/lib/queries";

/**
 * A JSON-LD block.
 *
 * React renders this <script> as plain markup, and Google reads it wherever it
 * sits, head or body. `<` is escaped so a product description can never close
 * the script early and turn the rest of the page into a parse error.
 */
export function JsonLd({ data }: { data: JsonLdNode | JsonLdNode[] | null }) {
  if (!data) return null;
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}

/**
 * Never on a page Google should not index, and never on an account screen: the
 * Organization is a claim about the shop, not about whoever is signed in.
 */
const PRIVATE_PREFIX = /^\/(admin|login|setup|forgot-password|reset-password|oauth|api|mcp)(\/|$)/;

/**
 * The shop's identity, once per storefront page.
 *
 * Sits inside the query provider so it can read the settings the root loader
 * already fetched. The first server render has them; a client navigation reads
 * the same cache entry, so the markup does not change after hydration.
 */
export function SiteJsonLd() {
  const { data: settings } = useStoreSettings();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  if (PRIVATE_PREFIX.test(pathname)) return null;
  return <JsonLd data={[organizationSchema(settings ?? null), websiteSchema(settings ?? null)]} />;
}
