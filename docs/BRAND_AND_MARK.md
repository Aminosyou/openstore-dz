# DZ WEAR — brand mark and storefront direction

Status: the mark is in the build; the direction below is partly applied and
partly a proposal. Every claim marked **(verified)** was read from the code or
the live shop settings, not assumed.

---

## 1. The mark

### Files

| File | Use |
| --- | --- |
| `public/brand/dzwear-mark.svg` | Primary. Masthead, footer, menu, social avatars. |
| `public/brand/dzwear-favicon.svg` | Browser tab. The Z alone, thicker. |
| `public/brand/dzwear-mark-mono.svg` | One-colour print, embroidery, clothing tags. |

`public/logo.svg` and `public/favicon.svg` are the previous mark and are now
referenced nowhere in `src`. PWA icons (`icon-192.png`, `icon-512.png`) are
still the old artwork and need regenerating from the new plate.

### Anatomy

A plate with two opposite corners cut at 45°, a heavy cream `D`, an accent `Z`,
a halftone dot field in the top-left, and the bottom-right corner knocked off
and floating a hairline away from the plate.

That last part is the whole idea. It is the mark's only gesture — a panel break,
the way a manga frame is cut. Without it the logo is a `DZ` in a hexagon, which
is what the previous mark was.

### Colour

Only existing tokens, so the mark can never drift from the shop:

- ink `#171512`
- paper `#F4EFE6`
- accent `#D9777A` — the theme's own dark-mode accent, reused as the mark's
  one colour

The old logo's `#BE185D` appears nowhere in `src/styles.css` **(verified)**. It
was the only colour on the site that the design system did not own.

### Rules

- **Minimum size:** 24px for the plate, 16px for the favicon. Below 24px the
  screentone and the corner shard are gone and only the silhouette is left.
- **Clear space:** half the plate's width on all four sides.
- **Never** recolour the `Z` or the `D` individually, put the plate on a
  photograph without the paper margin, or add a second accent.
- **Arabic lockup:** mark on the right, `letter-spacing: 0`. Tracking breaks
  joined Arabic letters; this is already enforced in `styles.css` **(verified)**.
- **Outline wordmark** (`WEAR` as open strokes) is a once-per-page cue. Twice
  reads as a template.

### Where it is wired

`src/components/storefront/brand-mark.tsx`. The owner's uploaded `logo_url` wins
when one exists; otherwise the plate is the fallback. It replaced a 9px accent
square in the masthead, the footer and the mobile menu **(applied)**.

---

## 2. Storefront direction

The system in `src/styles.css` is already strong and documented: paper stock,
ink type, one oxblood accent, photography set the palette, no card frames. Do
not replace it. The gap is not the system — it is that **all four universes wear
the same skin**.

### The four universes

`/anime`, `/streetwear`, `/football`, `/algeria-design` currently differ by
content and tabs only. `anime.tsx` and `anime-shop.tsx` are structurally the
same as every other universe **(verified)**: filters, tabs, grid.

Direction: **one gesture per universe, drawn from type and rhythm, never a new
palette.** The shop must still look like one shop.

- **Anime** — the manga register. Outline display type for the section title,
  a halftone band behind the tab row, and the corner-cut motif from the mark
  reused as a section divider. This is where the logo's language belongs.
- **Streetwear** — full-bleed photography, tight crop, the grid allowed to go
  edge to edge.
- **Football** — a scoreboard rhythm: numbers set in mono, rules between rows.
- **Algeria design** — the most editorial of the four: generous margins, the
  wordmark given room, the accent used once.

### Typography

Keep Geist + Cairo + IBM Plex Mono. The one addition worth making: a display
register with `text-transform: uppercase` and a negative tracking only for
Latin, already gated behind `html[dir="rtl"]` in `styles.css` **(verified)**.

### What to fix, in order

1. **The Arabic shop text is empty.** `tagline` and `description` are `null`
   while `tagline_fr` and `description_fr` are filled **(verified)**. An
   Arabic-first shop is shipping a French-only identity line, and the hero lede
   falls back to generic interface copy. This is the single largest brand hole.
2. **No social links.** Instagram, Facebook and TikTok are all `null`
   **(verified)**, so the footer's social row renders nothing. For an Algerian
   apparel brand, Instagram is the storefront.
3. **The announcement bar is off** (`announcement_enabled: false`) **(verified)**.
   It is the one place a delivery promise can be made above the fold.
4. **PWA icons are the old mark** (see §1).

### Copy drafts for §1 (not applied — owner's voice)

- Arabic tagline: `هويتنا، أسلوبك`
- Arabic description: `ملابس جزائرية بتصاميم عصرية: أنمي، ستريت وير، وكرة القدم. الدفع عند الاستلام والتوصيل إلى 69 ولاية.`
- French tagline: `NOTRE IDENTITÉ, VOTRE STYLE` — drop the `— DZ WEAR`
  suffix. The store name is already next to it in every lockup, and the current
  value uses an em dash, which shop text must not contain **(verified in live
  settings)**.

---

## 3. Provenance

- Design system, tokens, RTL rules, universe wiring: read from
  `src/styles.css`, `src/routes/*`, `src/lib/anime-shop.ts`.
- Shop copy status: read from the live shop settings.
- General UI/UX guidance: the `ui-ux-pro-max` skill's built-in priority table.
  Its searchable database (`scripts/search.py` and its data files) is **not
  installed** in this environment, so no result in this document comes from that
  database. Treat §2's universe direction as judgement, not a match.
