import { Banknote, Headphones, RotateCcw, Truck } from "lucide-react";
import { useI18n } from "@/lib/i18n-context";
import type { CatalogueProduct, StoreSettings } from "@/lib/queries";

/**
 * Campaign hero.
 *
 * The previous campaign photograph, full width, with no slogan on top of it.
 * The hero is a frame: the picture carries the statement, and the single line
 * of small print under it says what the picture is and is not.
 *
 * Two crops of the same shoot are served: the wide 16:9 group shot from 641px
 * up, and its square crop under it, so the four silhouettes fill a phone
 * instead of being cropped away by the sides of a landscape sliver. The page
 * title stays in the DOM for structure and screen readers, hidden from sight
 * so nothing is drawn over the photograph.
 */
export function HomeHero({
  settings,
}: {
  settings: StoreSettings | null;
  products: CatalogueProduct[];
}) {
  const { t } = useI18n();

  return (
    <section className="dz-hero" aria-labelledby="dz-hero-title">
      <h1 id="dz-hero-title" className="dz-visually-hidden">
        {settings?.name ?? "DZ WEAR"}
      </h1>

      <div className="dz-hero-media">
        <picture>
          <source
            media="(max-width: 640px)"
            type="image/webp"
            srcSet="/campaign/campaign-four.webp"
          />
          <source media="(max-width: 640px)" srcSet="/campaign/campaign-four.png" />
          <source type="image/webp" srcSet="/campaign/campaign-hero.webp" />
          <img
            src="/campaign/campaign-hero.png"
            alt={t("home.campaign.alt")}
            width={1376}
            height={768}
            loading="eager"
            fetchPriority="high"
            decoding="async"
          />
        </picture>
      </div>

      <p className="dz-hero-note container-page">{t("home.campaign.disclaimer")}</p>
    </section>
  );
}

/**
 * Trust bar.
 *
 * Every claim here is one the platform actually keeps: cash on delivery is the
 * only payment method, coverage is all 69 wilayas, and the return window is a
 * real setting. Nothing is decorative marketing copy.
 */
export function TrustBar({ returnsDays }: { returnsDays: number }) {
  const { t } = useI18n();

  const items = [
    { icon: Banknote, title: t("home.trust.cod.title"), body: t("home.trust.cod.body") },
    { icon: Truck, title: t("home.trust.delivery.title"), body: t("home.trust.delivery.body") },
    {
      icon: RotateCcw,
      title: t("home.trust.returns.title", { days: returnsDays }),
      body: t("home.trust.returns.body"),
    },
    { icon: Headphones, title: t("home.trust.support.title"), body: t("home.trust.support.body") },
  ] as const;

  return (
    <section className="store-trust">
      <div className="container-page store-trust-grid">
        {items.map((item) => (
          <div key={item.title} className="store-trust-item">
            <item.icon size={20} aria-hidden="true" />
            <h3>{item.title}</h3>
            <p>{item.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
