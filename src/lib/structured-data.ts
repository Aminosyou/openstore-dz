/**
 * schema.org descriptions of the shop, for Google.
 *
 * A search engine that only reads HTML has to guess what a page is: whether
 * "3 400 DA" is a price, whether the shop is called DZ WEAR or "OpenStore DZ",
 * whether a hoodie is in stock. JSON-LD states it outright, and Google uses it
 * for product rich results, the site-name line under a result, and the entity
 * it builds about the brand.
 *
 * Everything here is derived from real rows. A field the shop does not have is
 * omitted rather than invented: an aggregateRating with no reviews behind it is
 * a spam signal, so the rating appears only when reviews do.
 */

import { localized, type Locale } from "./i18n";
import { SITE_NAME, SITE_URL } from "./site";
import { sortVariants, type CatalogueProduct, type PublicReview } from "./queries";
import type { StoreSettings } from "./store-settings";

export type JsonLdNode = Record<string, unknown>;

/** Absolute URL for schema.org: a relative path is resolved against the origin. */
function absoluteUrl(url: string): string {
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `${SITE_URL}${trimmed.startsWith("/") ? "" : "/"}${trimmed}`;
}

/**
 * Description text as Google wants it: no markup, no runs of whitespace.
 * Descriptions are written by the owner, but they can carry a stray tag and a
 * JSON string is unforgiving about the rest of the page.
 */
function plainText(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Every distinct photo, in variant order, as absolute URLs. */
function productImages(product: CatalogueProduct): string[] {
  const seen = new Set<string>();
  const images: string[] = [];
  for (const variant of product.product_variants ?? []) {
    for (const image of variant.variant_images ?? []) {
      const url = image.url?.trim();
      if (!url || seen.has(url)) continue;
      seen.add(url);
      images.push(absoluteUrl(url));
    }
  }
  return images;
}

function organisationId(): string {
  return `${SITE_URL}/#organization`;
}

/**
 * The shop as an entity: who it is, where to reach it, its profiles.
 *
 * `@id` is stable so the WebSite and every Product can point at the same node
 * instead of restating the brand on each page.
 */
export function organizationSchema(settings: StoreSettings | null): JsonLdNode {
  const name = settings?.name?.trim() || SITE_NAME;
  const phone = settings?.phone?.trim() || settings?.whatsapp?.trim();
  const email = settings?.email?.trim();

  const node: JsonLdNode = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": organisationId(),
    name,
    url: SITE_URL,
    areaServed: "DZ",
  };

  const logo = settings?.logo_url?.trim();
  if (logo) node.logo = absoluteUrl(logo);

  const sameAs = [settings?.instagram_url, settings?.facebook_url, settings?.tiktok_url]
    .map((url) => url?.trim())
    .filter((url): url is string => Boolean(url));
  if (sameAs.length > 0) node.sameAs = sameAs;

  if (phone || email) {
    const contactPoint: JsonLdNode = {
      "@type": "ContactPoint",
      contactType: "customer service",
      areaServed: "DZ",
      availableLanguage: ["ar", "fr", "en"],
    };
    if (phone) contactPoint.telephone = phone;
    if (email) contactPoint.email = email;
    node.contactPoint = contactPoint;
  }

  const address = settings?.address?.trim();
  if (address) {
    // The settings hold one written line ("Alger, Algeria"). Google wants the
    // locality as its own field, and flagged it as a warning when it was buried
    // in streetAddress. The first comma-separated part is the city; a postal
    // code is taken only when the owner actually wrote one.
    const parts = address
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    const postalCode = address.match(/\b\d{4,6}\b/)?.[0];

    const postal: JsonLdNode = { "@type": "PostalAddress", addressCountry: "DZ" };
    // A line that is just "city, country" would repeat itself in both fields.
    if (parts.length >= 3) postal.streetAddress = address;
    if (parts.length >= 2) postal.addressLocality = parts[0];
    if (postalCode) postal.postalCode = postalCode;
    node.address = postal;
  }

  return node;
}

/**
 * The site itself, with the address bar's search box wired to /search.
 *
 * Google shows a "sitelinks search box" from this, and the `publisher` link
 * tells it which Organization owns the domain.
 */
export function websiteSchema(settings: StoreSettings | null): JsonLdNode {
  const name = settings?.name?.trim() || SITE_NAME;
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    name,
    url: SITE_URL,
    inLanguage: ["ar", "fr", "en"],
    publisher: { "@id": organisationId() },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${SITE_URL}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

/**
 * One product page.
 *
 * Returns null when there is no usable price: a Product without an offer earns
 * no rich result and only gives Google an error to report.
 *
 * Sizes carry different prices, so the offer is an AggregateOffer spanning the
 * cheapest and dearest. `availability` uses the real stock.
 */
export function productSchema(
  product: CatalogueProduct,
  options: { reviews?: PublicReview[]; locale?: Locale } = {},
): JsonLdNode | null {
  const { reviews = [], locale = "ar" } = options;

  const active = sortVariants(product.product_variants ?? []);
  const variants = active.length > 0 ? active : (product.product_variants ?? []);
  const prices = variants
    .map((variant) => variant.price)
    .filter((price) => Number.isFinite(price) && price > 0);
  if (prices.length === 0) return null;

  const stock = variants.reduce((sum, variant) => sum + Math.max(0, variant.stock), 0);
  const url = `${SITE_URL}/product/${product.slug}`;
  const name = localized(locale, product.name, product.name_fr);
  const description = plainText(
    localized(locale, product.description ?? "", product.description_fr),
  );
  const images = productImages(product);

  const node: JsonLdNode = {
    "@context": "https://schema.org",
    "@type": "Product",
    name,
    brand: { "@type": "Brand", name: SITE_NAME },
    url,
    sku: variants.find((variant) => variant.sku)?.sku ?? product.slug,
    offers: {
      "@type": "AggregateOffer",
      url,
      priceCurrency: "DZD",
      lowPrice: String(Math.min(...prices)),
      highPrice: String(Math.max(...prices)),
      offerCount: String(prices.length),
      availability:
        stock > 0 && active.length > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
      seller: { "@id": organisationId() },
    },
  };

  if (description) node.description = description;
  if (images.length > 0) node.image = images;
  if (product.categories?.name) {
    node.category = localized(locale, product.categories.name, product.categories.name_fr);
  }

  // Google requires an aggregate rating to reflect ratings actually shown on
  // the page, which these are. With none, the field stays out.
  if (reviews.length > 0) {
    const average = reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length;
    node.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: average.toFixed(1),
      reviewCount: String(reviews.length),
      bestRating: "5",
      worstRating: "1",
    };

    // The individual reviews, which Search Console asks for separately from
    // the average. Google only accepts reviews a visitor can read on the page,
    // and ProductDetail renders exactly these, so none is invented here.
    // Ten is enough for a rich result and keeps the JSON-LD small.
    node.review = reviews.slice(0, 10).map((review) => {
      const body = plainText(review.comment);
      const reviewNode: JsonLdNode = {
        "@type": "Review",
        author: {
          "@type": "Person",
          name: review.customer_name.trim() || "عميل",
        },
        reviewRating: {
          "@type": "Rating",
          ratingValue: String(review.rating),
          bestRating: "5",
          worstRating: "1",
        },
        datePublished: review.created_at.slice(0, 10),
      };
      if (body) reviewNode.reviewBody = body;
      if (review.image_url) reviewNode.image = absoluteUrl(review.image_url);
      return reviewNode;
    });
  }

  return node;
}
