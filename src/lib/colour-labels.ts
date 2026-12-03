import type { Locale } from "./i18n";

/**
 * Colour names are stored once, in French, on the variant row ("Noir",
 * "Blanc", …). That value is the variant's identity: the cart key, the label
 * copied into an order and the WhatsApp message all compare or print it. So it
 * is translated at render time here, and never rewritten in the data.
 *
 * French is returned untouched. Arabic and English look the name up; a colour
 * the table does not know keeps its stored spelling rather than turning blank.
 */
type Translation = { ar: string; en: string };

const COLOURS: Record<string, Translation> = {
  noir: { ar: "أسود", en: "Black" },
  blanc: { ar: "أبيض", en: "White" },
  "blanc casse": { ar: "أبيض مكسور", en: "Off-white" },
  "noir et blanc": { ar: "أسود وأبيض", en: "Black and white" },
  gris: { ar: "رمادي", en: "Grey" },
  "gris clair": { ar: "رمادي فاتح", en: "Light grey" },
  "gris fonce": { ar: "رمادي داكن", en: "Dark grey" },
  "gris chine": { ar: "رمادي مبرقش", en: "Heather grey" },
  anthracite: { ar: "أنثراسيت", en: "Charcoal" },
  beige: { ar: "بيج", en: "Beige" },
  creme: { ar: "كريمي", en: "Cream" },
  ecru: { ar: "إيكرو", en: "Ecru" },
  ivoire: { ar: "عاجي", en: "Ivory" },
  marron: { ar: "بني", en: "Brown" },
  brun: { ar: "بني", en: "Brown" },
  camel: { ar: "جملي", en: "Camel" },
  taupe: { ar: "تاوب", en: "Taupe" },
  kaki: { ar: "كاكي", en: "Khaki" },
  vert: { ar: "أخضر", en: "Green" },
  "vert olive": { ar: "أخضر زيتوني", en: "Olive green" },
  "vert menthe": { ar: "أخضر نعناعي", en: "Mint green" },
  "vert sauge": { ar: "أخضر مريمي", en: "Sage green" },
  bleu: { ar: "أزرق", en: "Blue" },
  "bleu marine": { ar: "أزرق كحلي", en: "Navy blue" },
  "bleu ciel": { ar: "أزرق سماوي", en: "Sky blue" },
  "bleu roi": { ar: "أزرق ملكي", en: "Royal blue" },
  "bleu jean": { ar: "أزرق جينز", en: "Denim blue" },
  turquoise: { ar: "فيروزي", en: "Turquoise" },
  rouge: { ar: "أحمر", en: "Red" },
  bordeaux: { ar: "عنابي", en: "Burgundy" },
  rose: { ar: "وردي", en: "Pink" },
  "rose poudre": { ar: "وردي باهت", en: "Dusty pink" },
  violet: { ar: "بنفسجي", en: "Purple" },
  mauve: { ar: "موف", en: "Mauve" },
  lavande: { ar: "لافندر", en: "Lavender" },
  lilas: { ar: "ليلكي", en: "Lilac" },
  jaune: { ar: "أصفر", en: "Yellow" },
  moutarde: { ar: "خردلي", en: "Mustard" },
  orange: { ar: "برتقالي", en: "Orange" },
  dore: { ar: "ذهبي", en: "Gold" },
  or: { ar: "ذهبي", en: "Gold" },
  argente: { ar: "فضي", en: "Silver" },
  argent: { ar: "فضي", en: "Silver" },
  cuivre: { ar: "نحاسي", en: "Copper" },
};

/** Accents and separators are not reliable in hand-typed colour names. */
function normalize(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
}

/** The name a shopper should read for a stored colour name. */
export function colourLabel(locale: Locale, name: string): string {
  if (locale === "fr" || !name) return name;
  const entry = COLOURS[normalize(name)];
  return entry ? entry[locale] : name;
}

/**
 * A variant label as it is printed ("S / Noir"), with each token translated.
 * Sizes and anything unknown are left exactly as they are.
 */
export function localizeVariantLabel(locale: Locale, label: string): string {
  if (locale === "fr" || !label) return label;
  return label
    .split(" / ")
    .map((part) => colourLabel(locale, part))
    .join(" / ");
}
