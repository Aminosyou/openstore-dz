# Catalogue hand-off

`openstore-catalogue.csv` is a product-level sheet (UTF-8 with BOM, opens in Excel)
holding only products this repo already owns. Nothing here was imported, published or
seeded, and nothing in `supabase/` or the running database was touched.

## Import paths that exist (read from the code, not assumed)

| Path                                                                                     | What it does                                                                     | Limits                                             |
| ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | -------------------------------------------------- |
| Admin > Products (`/admin/product/:id`)                                                  | One product at a time, image upload included                                     | Manual                                             |
| MCP tools `create_product` -> `add_variants` -> `start_photo_upload` -> `update_product` | Programmatic creation. Products land as **draft**; publishing is a separate call | `add_variants` takes max 12 colours per call       |
| `scripts/catalogue/build-seed.mjs` -> `supabase/seed-catalogue.sql`                      | Generates SQL from `scripts/catalogue/products.mjs` and a local photo folder     | Dev-time; run in the SQL editor, i.e. a bulk write |

There is **no CSV importer** in the admin panel. A CSV is the source document; the rows
are created through one of the three paths above.

## What the sheet contains

10 products, all from `scripts/catalogue/products.mjs` - the shop's own photography and
own retail prices. Universe column: 6 fall in **Streetwear** (oversize tees), 4 are
catalogue-only (polo, sacoche, two shorts) because the brief's universes have no place
for them.

Column notes: `colours` is `Name #hex`, pipe-separated. `sizes` pipe-separated. `status`
is `draft` on every row. `image_folder` and `source_url` point at the photos.

## Identified gaps (all rows)

- **Stock.** No verified count exists. `seed-catalogue.sql` derives stock from a hash;
  `add_variants` defaults to 999 (made to order). The owner must confirm real stock.
- **SKU.** None assigned.
- **Weight and dimensions.** Absent. Guepex charges on volumetric weight, so these are
  needed before delivery is quoted correctly.
- **Media location.** The photos are live and public, but on project
  `zupldepebwdasoziwjyt`; this workspace's `.env` points at `pqmpvyxhmiehxutfkvub`. They
  must be copied into that project's `product-media` bucket before import.
  One file was fetched to confirm: `.../acid-oversized-tshirt/noir/01.webp` -> 73.7 KB
  `image/webp`.
- **`tshirt-regular`.** Three colour names do not resolve to a hex or Arabic label
  (`Gris clair`, `Gris foncé`, `Vert bouteille` - the table spells them differently).
- **`sacoche-bandouliere`.** Single colour (`null`) and no sizes; `add_variants` requires
  at least one of each, so it needs a colour name and a "Unique" size.
- **Colour spelling duplicates** in `scripts/catalogue/colours.mjs`, six pairs that differ
  only by case (`Vert Passport`/`Vert passport`, `Bleu Ciel`/`Bleu ciel`,
  `Bleu Nuit`/`Bleu nuit`, `Bleu Roi Foncé`/`Bleu roi foncé`, `Bleu Vert`/`Bleu vert`,
  `Rose Clair`/`Rose clair`). Variants are de-duplicated by name, so the pairs would
  create two variants of the same colour.

## Duplicates in the selection

Five oversize tees (acid, premium, basic, 260 GSM, plus) separated only by weight and
price, and two shorts (classic, wide). They read as distinct garments in the source
photography, but the owner should confirm they are not the same blank in two price tiers
before all five are published.

## Structure that exists without products

The four universes are declared in `src/lib/universe-sections.ts`, not derived
from what happens to be in stock, so every shelf renders now with a count of
zero, an empty state when opened, and no invented product:

- Anime: nine collections (Attack on Titan, Blue Lock, Dandadan, Demon Slayer,
  Dragon Ball, Hunter x Hunter, Jujutsu Kaisen, Naruto, One Piece) plus Other
  anime. `/anime` shows the collections; `/anime/<series>` shows one.
- Streetwear: Oversize T-shirts, Hoodies, Cars, NYC, Minimal / Urban, Polos,
  Shorts, Accessories.
- Algeria Design: six themes (Flag, Amazigh, Casbah, Sahara, Constantine, Oran)
  and four piece types.
- Football Design: 5 European clubs + Other, 5 Algerian clubs + Other, and four
  piece types (tee, hoodie, tracksuit, sweatshirt).

A product is filed by the text it already carries, or by an admin category
(`anime-<series>`, `algeria-design`, `football-design`), and belongs to exactly
one universe in the order Anime, Football, Algeria Design, Streetwear. The
database still holds one category per product; the universes are the second axis,
and nothing was written to the database.

When you want real categories as well, create them in Admin > Categories. The
slugs the shelves already expect are `polos`, `shorts` and `bags` (Accessories);
every other shelf works from product text and needs no category.

## Anime and Football: 0 products

Not a formatting problem. No product exists in this repo for either universe, no supplier
or distributor is identified, and club badges and anime artwork are licensed material, so
no image or description can be taken from a shop that sells them. Nothing was generated
to fill the gap.

The next two decisions are yours:

1. Photos and prices for the pieces you already stock (the fastest route - the admin form
   takes them as they are).
2. A supplier or distributor who grants written image and resale rights. With that in
   hand the same CSV can be extended and imported through `create_product` + `add_variants`.

Source shops named in the brief (Zeno Style, ELITEWEAR) were not used: web search returned
no usable results in this session and the guessed domains did not resolve, so their pages
were never read. Nothing was copied from them.
