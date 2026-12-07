import { describe, expect, it } from "vitest";
import { productSchema } from "./structured-data";
import type { CatalogueProduct, PublicReview } from "./queries";

/** The product node as Google reads it, with only the fields under test. */
type ReviewNode = {
  "@type": string;
  author: { "@type": string; name: string };
  reviewRating: { ratingValue: string; bestRating: string; worstRating: string };
  datePublished: string;
  reviewBody?: string;
  image?: string;
};

type ProductNode = {
  "@type": string;
  aggregateRating?: { ratingValue: string; reviewCount: string };
  review?: ReviewNode[];
};

function product(overrides: Partial<CatalogueProduct> = {}): CatalogueProduct {
  return {
    id: "p1",
    slug: "hoodie-noir",
    name: "هودي أسود",
    name_fr: "Hoodie noir",
    description: "<p>هودي قطن ثقيل</p>",
    description_fr: null,
    kind: "single",
    status: "published",
    category_id: null,
    categories: null,
    published_at: "2026-01-01T00:00:00.000Z",
    product_variants: [
      {
        id: "v1",
        size: "M",
        color_name: "أسود",
        color_hex: "#000000",
        sku: "SKU-1",
        price: 6300,
        stock: 4,
        is_active: true,
        sort_order: 0,
        variant_images: [{ id: "i1", url: "/shirt.jpg", alt: null, sort_order: 0 }],
      },
    ],
    ...overrides,
  };
}

function review(overrides: Partial<PublicReview> = {}): PublicReview {
  return {
    id: "r1",
    product_id: "p1",
    customer_name: "سعاد",
    rating: 5,
    comment: "قماش ممتاز",
    image_url: null,
    created_at: "2026-11-26T09:40:39.80114+00:00",
    ...overrides,
  };
}

describe("productSchema", () => {
  it("leaves rating and reviews out when a product has none", () => {
    const node = productSchema(product()) as unknown as ProductNode;
    expect(node.aggregateRating).toBeUndefined();
    expect(node.review).toBeUndefined();
  });

  it("summarises the reviews it is given", () => {
    const node = productSchema(product(), {
      reviews: [review({ rating: 5 }), review({ id: "r2", rating: 4 })],
    }) as unknown as ProductNode;
    expect(node.aggregateRating).toEqual(
      expect.objectContaining({ ratingValue: "4.5", reviewCount: "2" }),
    );
  });

  it("writes one Review node per review, as Search Console asks", () => {
    const node = productSchema(product(), { reviews: [review()] }) as unknown as ProductNode;
    expect(node.review).toHaveLength(1);
    expect(node.review?.[0]).toEqual({
      "@type": "Review",
      author: { "@type": "Person", name: "سعاد" },
      reviewRating: { "@type": "Rating", ratingValue: "5", bestRating: "5", worstRating: "1" },
      datePublished: "2026-11-26",
      reviewBody: "قماش ممتاز",
    });
  });

  it("strips markup from the review body and drops an empty one", () => {
    const node = productSchema(product(), {
      reviews: [review({ comment: "  <p>  </p>  " })],
    }) as unknown as ProductNode;
    expect(node.review?.[0].reviewBody).toBeUndefined();
  });

  it("makes a review photo absolute", () => {
    const node = productSchema(product(), {
      reviews: [review({ image_url: "/review.jpg" })],
    }) as unknown as ProductNode;
    expect(node.review?.[0].image).toBe("https://www.dzwear.com/review.jpg");
  });

  it("caps the reviews at ten so the JSON-LD stays small", () => {
    const many = Array.from({ length: 12 }, (_, index) =>
      review({ id: `r${index}`, comment: `رأي ${index}` }),
    );
    const node = productSchema(product(), { reviews: many }) as unknown as ProductNode;
    expect(node.review).toHaveLength(10);
    // The summary still counts every review, not just the quoted ones.
    expect(node.aggregateRating?.reviewCount).toBe("12");
  });

  it("returns null when no variant has a usable price", () => {
    const free = product({
      product_variants: [
        {
          id: "v1",
          size: "M",
          color_name: null,
          color_hex: null,
          sku: null,
          price: 0,
          stock: 0,
          is_active: true,
          sort_order: 0,
          variant_images: [],
        },
      ],
    });
    expect(productSchema(free)).toBeNull();
  });
});
