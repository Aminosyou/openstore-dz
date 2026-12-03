# DZ WEAR — storefront identity 2026

## Direction

Reference for ambition: Palace Skateboards' campaign-led storefront — one big
photograph, type over it, a shop that behaves like a record label. Not copied:
no Palace mark, layout, photography or copy is used. What is borrowed is the
*posture*: the season sells the brand first, the products second.

DZ WEAR keeps its own identity: the DZ plate mark, four worlds, cash on
delivery, Arabic first.

## Palette

| Role | Value | Where |
| --- | --- | --- |
| Page | `#FFFFFF` | Shop, catalogue, product, forms |
| Ink | `#0A0A0A` | Masthead, hero, world row, universe heroes, footer |
| Ink text | `#FFFFFF` | On ink |
| Muted on ink | `rgba(255,255,255,.58)` | Supporting copy |
| Muted on white | `#6A6A6A` | Supporting copy |
| Hairline | `#E6E6E6` / `rgba(255,255,255,.16)` | Rules |
| **Signature red** | `#FF2D00` | Action, flags, one emphasis per screen |

No beige, no cream, no lime. Universe accents survive only as small signals:
anime `#7EF0FF`, streetwear `#C9F000`, algeria `#3EE08A`, football `#FF6A3D`.

## Campaign assets

`public/campaign/campaign-hero.png` (1376×768) and
`public/campaign/campaign-mobile.png` (768×1376). Original generated imagery
for the season, served as two crops so a phone gets a composition made for it.

**These are campaign images, not product photos.** They never appear on a
product page and never stand in for stock. The hero's corner card names a real
catalogue piece, read live.

Photographic brief used: four models, brutalist concrete gallery, hard raking
light, oversized black garmentry, one red accent, medium-format look, no
lettering or logos.

## Where the identity lives

- `src/storefront-v2.css` — the whole storefront language. Tokens, type,
  masthead, campaign hero, world row, product grid, universe pages, product
  detail, footer, mobile menu, ticker, RTL.
- `src/styles.css` — the old `.store` token block was **deleted**, not
  overridden; the mobile-menu token block was rewritten to the ink pair.
  Admin and auth still read the `:root` system.
- Scoped to `.store` (and `.store-mobile-menu` for the portalled menu), so the
  admin, setup and auth screens are untouched.

## Structure

- **Masthead** — black bar, mark, mono nav, red underline on the active item.
- **Campaign hero** — full-bleed photograph, `QUATRE UNIVERS, UNE IDENTITÉ`
  with the second line in red, two actions, four worlds as a bottom rail, real
  featured piece in the corner.
- **Four worlds** — one row of four full-height photographs, hairline gaps,
  name and count at the foot. A world with no photograph renders a hatched
  panel with its numeral as an outline watermark — never an empty grey box.
- **Product grid** — four columns desktop, two on phones, 3:4 frames on white,
  name and price as a caption, red flags. A single featured piece gets a
  horizontal spread with display-size type.
- **Product detail** — gallery on white, display title, one framed buy box with
  red Commander, square swatches and 58×50 size chips.
- **Footer** — black, oversized wordmark.

## Rollback

Delete `import "../storefront-v2.css";` in `src/routes/__root.tsx`. Everything
else in the diff (mark, `BrandMark`, `data-universe`, `data-stagger`,
`data-count`, `data-count`-gated grids) is inert without it.

## Verification

`tsc --noEmit`, `eslint`, and `npm run build` all pass. Rendered in Chromium at
390 / 768 / 1440 in French and Arabic: 30 page loads, zero horizontal overflow,
`dir=rtl` correct. Cart opens, checkout renders with 6 fields and a submit,
the product order form opens with 6 fields. No order was submitted.

## Accessibility

Red `#FF2D00` carries near-black text, not white: 5.6:1 against 3.7:1. Every
accent label — buttons, flags, the promo band, the hero rail on hover — reads at
AA at the sizes they are set in. The promo's supporting line no longer inherits
the 0.8 opacity that dropped it to about 2:1.

## Dark theme

Audited at 1440 in Chromium across home, product, anime and catalogue. A band is
now a deeper black (`#000000`) on the `#0A0A0A` page rather than a white slab;
the page behind the storefront no longer carries the retired warm dark
(`#121110`). Scoped with `body:has(.store)` so the admin keeps its own surface.

## Icons

`icon-192.png` and `icon-512.png` are regenerated from the new mark on ink,
matching `dzwear-favicon.svg`. The mark itself now uses the brand red `#FF2D00`
and neutral ink `#0A0A0A` instead of the retired pink and warm black.

## Known gaps

- One product in the catalogue, so shelves look sparse. That is content, not
  layout.
- Streetwear, Football and Algeria have no photography yet; they show the
  typographic panel.
- `public/favicon.svg` and `public/logo.svg` are the previous mark and are no
  longer referenced; they can be deleted.
