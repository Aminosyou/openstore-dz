import { Link } from "@tanstack/react-router";
import { PackageX } from "lucide-react";
import { useI18n } from "@/lib/i18n-context";

/**
 * What a product link shows when the product is gone.
 *
 * A shared or bookmarked link outlives the product: the shop is edited, a
 * piece is archived or its slug changes. The generic "page not found" tells the
 * buyer nothing they can act on, so this route states what happened and offers
 * the two places worth going next. The response stays a 404 for search engines.
 */
export function ProductUnavailable() {
  const { t } = useI18n();

  return (
    <div className="container-page flex flex-col items-start gap-5 py-16 sm:py-24">
      <span className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-on-surface-muted">
        <PackageX size={15} aria-hidden="true" />
        404
      </span>
      <h1 className="store-page-title">{t("product.unavailable.title")}</h1>
      <p className="max-w-[46ch] text-sm leading-relaxed text-on-surface-muted">
        {t("product.unavailable.body")}
      </p>
      <div className="flex flex-wrap gap-3">
        <Link to="/anime" className="store-btn store-btn--fill">
          {t("anime.tab.all")}
        </Link>
        <Link to="/catalogue" className="store-btn store-btn--ghost">
          {t("store.breadcrumbShop")}
        </Link>
      </div>
    </div>
  );
}

/** Shown while a product page is being fetched after a client-side click. */
export function ProductPending() {
  return (
    <div className="container-page py-10 sm:py-14" aria-busy="true" data-testid="product-pending">
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-14">
        <div className="aspect-[4/5] w-full animate-pulse bg-surface-mid" />
        <div className="flex flex-col gap-4">
          <div className="h-9 w-2/3 animate-pulse bg-surface-mid" />
          <div className="h-6 w-28 animate-pulse bg-surface-mid" />
          <div className="h-10 w-40 animate-pulse bg-surface-mid" />
          <div className="h-12 w-full animate-pulse bg-surface-mid" />
        </div>
      </div>
    </div>
  );
}
