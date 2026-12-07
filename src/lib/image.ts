import { getSupabase } from "./supabase/client";

/**
 * Product image handling.
 *
 * A photo straight off an Algerian phone is typically 3-5 MB at 4000px, which is
 * a bad thing to upload over mobile data and a worse thing to serve to a buyer
 * on 3G. Everything is therefore decoded, scaled down and re-encoded in the
 * browser before it is sent, which turns a 4 MB photo into roughly 150-300 KB.
 *
 * WebP first with a JPEG fallback: WebP is 25-35% smaller at the same quality
 * and is supported by every browser that can run this app, but the encoding path
 * is version-dependent, so the fallback is not optional.
 */

const MAX_EDGE = 1600;
const QUALITY = 0.82;
const BUCKET = "product-media";

export type UploadOutcome = { url: string | null; error: string | null };

/**
 * A crop applied before upload: `aspect` is width / height, `focus` is which
 * part of a too-tall photo survives (0 top, 0.5 centre, 1 bottom). A too-wide
 * photo is always trimmed evenly on both sides.
 */
export type Frame = { aspect: number; focus: number };

/** The storefront shows product photos at 4:5, so uploads are cut to it. */
export const PRODUCT_ASPECT = 4 / 5;

/**
 * The shop logo is not a product photo: Google reads it from the Organization
 * node as the brand's mark, and ignores anything under 112x112 that is not
 * square. A 49x64 upload therefore looks fine in the admin and never appears in
 * search, which is exactly the trap this guard closes.
 */
export const LOGO_EDGE = 512;
export const MIN_LOGO_EDGE = 112;

/** Decode a file into a bitmap, whichever route the browser supports. */
async function decode(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file);
    } catch {
      // Falls through to the <img> path below.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("That file is not a readable image."));
      image.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

function dimensions(source: ImageBitmap | HTMLImageElement): { w: number; h: number } {
  if ("naturalWidth" in source) {
    return { w: source.naturalWidth, h: source.naturalHeight };
  }
  return { w: source.width, h: source.height };
}

/** The part of the source to keep: all of it, or the frame's crop. */
export function cropRect(w: number, h: number, frame?: Frame) {
  if (!frame) return { sx: 0, sy: 0, cw: w, ch: h };
  if (w / h > frame.aspect) {
    const cw = Math.round(h * frame.aspect);
    return { sx: Math.round((w - cw) / 2), sy: 0, cw, ch: h };
  }
  const ch = Math.round(w / frame.aspect);
  return { sx: 0, sy: Math.round((h - ch) * frame.focus), cw: w, ch };
}

/** The largest square a logo can give, taken from the centre. */
export function logoCropRect(w: number, h: number) {
  return cropRect(w, h, { aspect: 1, focus: 0.5 });
}

/**
 * Why a logo cannot be used, or null when it can. The check runs on the source
 * pixels: cropping a 49x64 image gives a 49x49 square, still under Google's
 * floor, so a small upload is refused rather than silently shipped.
 */
export function logoSizeError(w: number, h: number): string | null {
  if (Math.min(w, h) >= MIN_LOGO_EDGE) return null;
  return `That logo is ${w}x${h}. Google needs a square of at least ${MIN_LOGO_EDGE}x${MIN_LOGO_EDGE}.`;
}

/**
 * Crop to the frame, if any, then scale so the longest edge is `MAX_EDGE`.
 * Images already smaller are left at their own size rather than upscaled:
 * enlarging a 600px photo only makes the file bigger without adding detail.
 */
async function resizeImage(file: File, frame?: Frame): Promise<Blob> {
  const source = await decode(file);
  const { w: fullW, h: fullH } = dimensions(source);
  const { sx, sy, cw: w, ch: h } = cropRect(fullW, fullH, frame);
  const scale = Math.min(1, MAX_EDGE / Math.max(w, h));
  const width = Math.max(1, Math.round(w * scale));
  const height = Math.max(1, Math.round(h * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot process images.");

  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source as CanvasImageSource, sx, sy, w, h, 0, 0, width, height);
  if ("close" in source) source.close();

  const asWebp = await toBlob(canvas, "image/webp");
  if (asWebp) return asWebp;
  const asJpeg = await toBlob(canvas, "image/jpeg");
  if (asJpeg) return asJpeg;

  // Last resort: send the original rather than failing the upload.
  return file;
}

/**
 * A logo, cut to the centre square and scaled to `LOGO_EDGE`.
 *
 * Unlike a product photo this is always squared and never left at its own size:
 * a logo is displayed small and round-ish in search and in the admin, and an
 * odd aspect ratio is the one thing that makes it look broken.
 */
async function resizeLogo(file: File): Promise<Blob> {
  const source = await decode(file);
  const { w, h } = dimensions(source);

  const problem = logoSizeError(w, h);
  if (problem) {
    if ("close" in source) source.close();
    throw new Error(problem);
  }

  const { sx, sy, cw, ch } = logoCropRect(w, h);
  const canvas = document.createElement("canvas");
  canvas.width = LOGO_EDGE;
  canvas.height = LOGO_EDGE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser cannot process images.");

  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source as CanvasImageSource, sx, sy, cw, ch, 0, 0, LOGO_EDGE, LOGO_EDGE);
  if ("close" in source) source.close();

  const asWebp = await toBlob(canvas, "image/webp");
  if (asWebp) return asWebp;
  const asPng = await toBlob(canvas, "image/png");
  if (asPng) return asPng;

  return file;
}

function toBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, QUALITY);
  });
}

function extensionFor(type: string): string {
  if (type === "image/webp") return "webp";
  if (type === "image/png") return "png";
  if (type === "image/avif") return "avif";
  return "jpg";
}

/** Store one already-encoded image and return its public URL. */
async function putObject(path: string, blob: Blob): Promise<UploadOutcome> {
  // The bucket caps at 8 MB; resizing makes this almost impossible to hit, but
  // checking here gives a readable message instead of a storage error.
  if (blob.size > 8 * 1024 * 1024) {
    return { url: null, error: "That image is too large even after resizing." };
  }

  const { error } = await getSupabase()
    .storage.from(BUCKET)
    .upload(path, blob, { contentType: blob.type, upsert: false });

  if (error) return { url: null, error: error.message };

  const { data } = getSupabase().storage.from(BUCKET).getPublicUrl(path);
  return { url: data.publicUrl, error: null };
}

/**
 * Resize, then upload under `products/<folder>/<random>.<ext>`.
 *
 * Randomising the filename means replacing an image never overwrites the old
 * bytes, so a CDN or a browser holding the old URL cannot serve a stale photo,
 * and it removes any need to sanitise a user-supplied filename.
 */
async function upload(
  file: File,
  folder: string,
  resize: (file: File) => Promise<Blob>,
): Promise<UploadOutcome> {
  if (!file.type.startsWith("image/")) {
    return { url: null, error: "That file is not an image." };
  }

  let blob: Blob;
  try {
    blob = await resize(file);
  } catch (error) {
    return {
      url: null,
      error: error instanceof Error ? error.message : "Could not read that image.",
    };
  }

  return putObject(`products/${folder}/${crypto.randomUUID()}.${extensionFor(blob.type)}`, blob);
}

/** Upload one product image and return its public URL. */
export async function uploadProductImage(
  file: File,
  productId: string,
  frame?: Frame,
): Promise<UploadOutcome> {
  return upload(file, productId, (source) => resizeImage(source, frame));
}

/**
 * Upload the shop logo: squared, at least `MIN_LOGO_EDGE`, and stored under
 * `products/brand/` so it sits beside the product media it belongs with.
 */
export async function uploadBrandLogo(file: File): Promise<UploadOutcome> {
  return upload(file, "brand", resizeLogo);
}

/**
 * Best-effort removal of an uploaded object. Called when a variant image row is
 * deleted so storage does not accumulate orphans.
 *
 * Failure is swallowed on purpose: a leftover object costs fractions of a
 * dinar, and blocking the user's delete on a storage hiccup would be worse.
 */
/**
 * The storage key a public URL names.
 *
 * Returns null when the address is not one of ours, or when it carries an
 * invalid percent escape: such a string cannot name a stored object, and
 * `decodeURIComponent` throws on it rather than returning one.
 */
export function storageKey(publicUrl: string): string | null {
  const marker = `/${BUCKET}/`;
  const index = publicUrl.indexOf(marker);
  if (index === -1) return null;
  try {
    return decodeURIComponent(publicUrl.slice(index + marker.length));
  } catch {
    return null;
  }
}

export async function deleteProductImage(publicUrl: string): Promise<void> {
  const path = storageKey(publicUrl);
  if (!path) return;
  await getSupabase()
    .storage.from(BUCKET)
    .remove([path])
    .catch(() => undefined);
}
