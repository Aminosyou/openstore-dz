import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ErrorState, ProductSkeleton } from "@/components/ui/feedback";
import { Pagination } from "@/components/ui/pagination";
import { useI18n } from "@/lib/i18n-context";
import { useUniverseFeed } from "@/lib/universe-feed";
import { ANIME_TABS, animeCounts, filterAnime, type AnimeTab } from "@/lib/anime-shop";
import { universeConfig } from "@/lib/universes";
import { ProductGrid } from "./product-card";

const ANIME_PER_PAGE = 100;

const TAB_LABEL = {
  all: "anime.tab.all",
  hoodie: "anime.tab.hoodies",
  sets: "anime.tab.sets",
  tee: "anime.tab.tees",
} as const;

/**
 * The Anime shop.
 *
 * One page, one grid, four tabs: everything, hoodies, sets and tees. A buyer who
 * wants a hoodie taps Hoodies; a buyer who wants to browse sees the whole shelf
 * first. Nothing here nests, and nothing asks the buyer to learn a second
 * navigation.
 */
export function AnimeShop({ tab }: { tab: AnimeTab }) {
  // Remounting per tab puts the pager back on page one, without an effect that
  // would reset state after a first paint the buyer can already see.
  return <AnimeShopBody key={tab} tab={tab} />;
}

function AnimeShopBody({ tab }: { tab: AnimeTab }) {
  const { t } = useI18n();
  const feed = useUniverseFeed();

  const members = useMemo(() => feed.data ?? [], [feed.data]);
  const products = useMemo(() => filterAnime(members, tab), [members, tab]);
  const counts = useMemo(() => animeCounts(members), [members]);

  // The anime shelf is the biggest universe, so it pages like the catalogue
  // instead of drawing every piece at once.
  const [page, setPage] = useState(1);
  const pageCount = Math.max(Math.ceil(products.length / ANIME_PER_PAGE), 1);
  const current = Math.min(page, pageCount);
  const visible = products.slice((current - 1) * ANIME_PER_PAGE, current * ANIME_PER_PAGE);

  if (feed.isPending && !feed.data) {
    return (
      <div className="container-page py-12">
        <div className="product-grid">
          {Array.from({ length: 8 }, (_, index) => (
            <ProductSkeleton key={index} />
          ))}
        </div>
      </div>
    );
  }

  if (feed.isError) {
    return (
      <div className="container-page py-12">
        <div className="mx-auto flex max-w-xl flex-col gap-4">
          <ErrorState message={feed.error.message} onRetry={() => void feed.refetch()} />
        </div>
      </div>
    );
  }

  // The universe's opening frame is a campaign photograph. It is cropped for
  // the panel, so the media is styled as a photograph rather than as a product
  // cutout on white (see `.is-campaign` in storefront-v2.css).
  const heroImage = "/campaign/anime-section.jpg";

  return (
    <div
      data-universe="anime"
      style={{ "--u-accent": universeConfig("anime").accent } as React.CSSProperties}
    >
      <section className="dz-anime-hero">
        <div className="dz-anime-hero-copy">
          <p className="dz-eyebrow">{t("universe.anime.kicker")}</p>
          <h1 className="dz-anime-title">{t("anime.shop.title")}</h1>
          <p className="dz-anime-lede">{t("anime.shop.intro")}</p>
        </div>
        {heroImage && (
          <div className="dz-anime-hero-media is-campaign">
            <picture>
              <source type="image/webp" srcSet="/campaign/anime-section.webp" />
              <img src={heroImage} alt="" loading="eager" decoding="async" />
            </picture>
          </div>
        )}
      </section>

      <div className="container-page">
        <nav className="anime-tabs" aria-label={t("anime.shop.tabsAria")}>
          {ANIME_TABS.map((key) => (
            <Link
              key={key}
              to="/anime"
              search={{ type: key }}
              className="anime-tab"
              data-active={tab === key || undefined}
              aria-current={tab === key ? "page" : undefined}
            >
              {t(TAB_LABEL[key])}
              <span className="anime-tab-count">{counts[key]}</span>
            </Link>
          ))}
        </nav>

        <div className="pb-16">
          {products.length > 0 ? (
            <>
              <ProductGrid products={visible} />
              <div className="pt-8">
                <Pagination
                  page={current}
                  pageCount={pageCount}
                  onPageChange={setPage}
                  testId="anime-pagination"
                />
              </div>
            </>
          ) : (
            <div className="anime-empty">
              <h2>{t("anime.empty.title")}</h2>
              <p>{t(tab === "all" ? "anime.empty.bodyAll" : "anime.empty.body")}</p>
              {tab !== "all" && (
                <Link to="/anime" search={{ type: "all" }} className="store-btn store-btn--fill">
                  {t("anime.tab.all")}
                </Link>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
