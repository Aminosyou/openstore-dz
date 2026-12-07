/**
 * The shop's public identity.
 *
 * One source for the name and origin that appear in page titles, the sitemap
 * and anything read by a machine. Spelling the brand in a single place is what
 * keeps "OpenStore DZ" from living on in a <title> after a rename: Google
 * indexed the old platform name from product and category pages long after the
 * shop had become DZ WEAR, and the stale name kept resurfacing in its results.
 */

/** Public origin, without a trailing slash. Apex redirects here. */
export const SITE_URL = "https://www.dzwear.com";

/** The shop's own name, used wherever settings are unavailable. */
export const SITE_NAME = "DZ WEAR";

/**
 * "Catalogue | DZ WEAR".
 *
 * The brand suffix is what a search result shows after the page's own name, and
 * what tells Google which site it is describing. A page that already *is* the
 * brand keeps the name alone rather than repeating it.
 */
export function pageTitle(name: string): string {
  const trimmed = name.trim();
  if (!trimmed || trimmed === SITE_NAME) return SITE_NAME;
  return `${trimmed} | ${SITE_NAME}`;
}
