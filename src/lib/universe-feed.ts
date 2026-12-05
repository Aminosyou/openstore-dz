import { keepPreviousData, queryOptions, useQuery } from "@tanstack/react-query";
import { getSupabase } from "./supabase/client";
import type { CatalogueProduct } from "./queries";

/**
 * One feed for the universe pages.
 *
 * `catalogue_page` filters one category and some text, not a derived universe,
 * so the universe is applied in the browser and the feed must therefore hold the
 * whole published catalogue. It used to ask for a fixed 96 rows, which silently
 * hid every product older than the newest 96: the five universe pages shared the
 * same truncated list, so a universe with real members could still render empty.
 *
 * The feed now pages the source in batches until the `total` the function returns
 * is reached, so there is no ceiling to hit as the shop grows.
 */
const FEED_BATCH_SIZE = 200;

/** Guard against a source that keeps reporting more rows than it sends. */
const FEED_MAX_BATCHES = 100;

async function fetchUniverseFeed(): Promise<CatalogueProduct[]> {
  const supabase = getSupabase();
  const products: CatalogueProduct[] = [];
  let offset = 0;

  for (let batch = 0; batch < FEED_MAX_BATCHES; batch++) {
    const { data, error } = await supabase.rpc("catalogue_page", {
      p_category_slug: null,
      p_query: null,
      p_sizes: null,
      p_colors: null,
      p_min_price: null,
      p_max_price: null,
      p_in_stock: false,
      p_sort: "newest",
      p_limit: FEED_BATCH_SIZE,
      p_offset: offset,
    });
    if (error) throw new Error(error.message);

    const page = (data ?? {}) as { products?: CatalogueProduct[]; total?: number };
    const rows = page.products ?? [];
    products.push(...rows);

    const total = typeof page.total === "number" ? page.total : products.length;
    // Nothing left, short page, or the whole catalogue read: stop.
    if (rows.length === 0 || rows.length < FEED_BATCH_SIZE || products.length >= total) break;
    offset += rows.length;
  }

  return products;
}

export const universeFeedQuery = () =>
  queryOptions({
    queryKey: ["universe-feed"] as const,
    queryFn: fetchUniverseFeed,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });

export function useUniverseFeed() {
  return useQuery(universeFeedQuery());
}
