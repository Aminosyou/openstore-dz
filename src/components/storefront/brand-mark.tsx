/**
 * The shop's mark.
 *
 * The owner's uploaded logo wins when there is one; otherwise the store falls
 * back to the DZ WEAR plate in `public/brand`. The plate is a static asset
 * rather than inline SVG so the browser can cache it once and reuse it in the
 * masthead, the footer and the menu.
 *
 * Decorative in every position it is used: the wordmark beside it already says
 * the shop's name, so repeating it here would make screen readers announce the
 * brand twice.
 */
export function BrandMark({ src }: { src?: string | null }) {
  return (
    <img className="brand-mark" src={src || "/brand/dzwear-mark.svg"} alt="" aria-hidden="true" />
  );
}
