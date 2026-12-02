import { findContentBox, fitInside } from "@/lib/image-trim";

/**
 * Gets a photo ready for the store, in the browser, before it is uploaded:
 * turned the right way up, cropped to the product, made no larger than 1200 x 1200 and
 * squeezed to a small file. A 10 MB phone photo becomes a few hundred KB, so uploads are
 * quick and every product looks the same size on the shelves.
 */
export const MAX_ORIGINAL_BYTES = 15 * 1024 * 1024; // the largest photo that may be picked
export const TARGET_BYTES = 550 * 1024; // what a prepared photo is squeezed under
export const MAX_SIDE = 1200;
const WORK_SIDE = 1600;

export const PHOTO_TYPES = ["image/png", "image/jpeg", "image/webp"];

export interface PreparedPhoto {
  file: File;
  width: number;
  height: number;
  /** True when plain background around the product was cut away. */
  trimmed: boolean;
}

function newCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function context(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("This browser cannot prepare photos.");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  return ctx;
}

/** Decodes the picture the right way up (phones store the rotation separately). */
async function decode(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close() };
    } catch {
      // Fall through to the <img> way below.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.decoding = "async";
    image.src = url;
    await image.decode();
    return { source: image, width: image.naturalWidth, height: image.naturalHeight, close: () => undefined };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

function hasSeeThroughPixels(canvas: HTMLCanvasElement): boolean {
  const { data } = context(canvas).getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 250) return true;
  }
  return false;
}

/** WebP where the browser can write it; otherwise PNG for see-through pictures and JPG for the rest. */
async function encode(canvas: HTMLCanvasElement, quality: number, seeThrough: boolean): Promise<Blob> {
  const webp = await toBlob(canvas, "image/webp", quality);
  if (webp && webp.type === "image/webp") return webp;
  if (seeThrough) {
    const png = await toBlob(canvas, "image/png");
    if (png) return png;
  }
  const flat = newCanvas(canvas.width, canvas.height);
  const ctx = context(flat);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, flat.width, flat.height);
  ctx.drawImage(canvas, 0, 0);
  const jpeg = await toBlob(flat, "image/jpeg", quality);
  if (!jpeg) throw new Error("This browser cannot prepare photos.");
  return jpeg;
}

const EXTENSION: Record<string, string> = { "image/webp": "webp", "image/png": "png", "image/jpeg": "jpg" };

export async function preparePhoto(file: File, options: { trim: boolean }): Promise<PreparedPhoto> {
  if (!PHOTO_TYPES.includes(file.type)) throw new Error("Choose a PNG, JPG or WebP photo.");
  if (file.size > MAX_ORIGINAL_BYTES) throw new Error("This photo is larger than 15 MB. Choose a smaller one.");

  let decoded: Awaited<ReturnType<typeof decode>>;
  try {
    decoded = await decode(file);
  } catch {
    throw new Error("This file could not be read as a photo.");
  }
  if (decoded.width < 1 || decoded.height < 1) throw new Error("This file could not be read as a photo.");

  // Work on a copy no larger than 1600 px: fast on a phone and plenty for a 1200 px result.
  const workSize = fitInside(decoded.width, decoded.height, WORK_SIDE);
  const work = newCanvas(workSize.width, workSize.height);
  const workContext = context(work);
  workContext.drawImage(decoded.source, 0, 0, workSize.width, workSize.height);
  decoded.close();

  const box = options.trim ? findContentBox(workContext.getImageData(0, 0, work.width, work.height).data, work.width, work.height) : null;
  // A little air around the product, the same for every photo.
  const pad = box ? Math.round(Math.max(box.width, box.height) * 0.04) : 0;
  const source = box ?? { x: 0, y: 0, width: work.width, height: work.height, background: null };
  const fullWidth = source.width + pad * 2;
  const fullHeight = source.height + pad * 2;

  const render = (maxSide: number): HTMLCanvasElement => {
    const size = fitInside(fullWidth, fullHeight, maxSide);
    const scale = size.width / fullWidth;
    const canvas = newCanvas(size.width, size.height);
    const ctx = context(canvas);
    if (box?.background) {
      ctx.fillStyle = `rgb(${box.background.join(",")})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(work, source.x, source.y, source.width, source.height, pad * scale, pad * scale, source.width * scale, source.height * scale);
    return canvas;
  };

  let side = MAX_SIDE;
  let quality = 0.82;
  let canvas = render(side);
  const seeThrough = hasSeeThroughPixels(canvas);
  let blob = await encode(canvas, quality, seeThrough);
  // Still heavy (a very detailed photo, or a browser that can only write PNG): give up a little
  // quality first, then a little size, until it fits.
  for (let attempt = 0; blob.size > TARGET_BYTES && attempt < 8; attempt += 1) {
    if (quality > 0.6 && blob.type !== "image/png") quality -= 0.1;
    else {
      side = Math.round(side * 0.85);
      canvas = render(side);
    }
    blob = await encode(canvas, quality, seeThrough);
  }

  const baseName = file.name.replace(/\.[^.]+$/, "").slice(0, 60) || "photo";
  return {
    file: new File([blob], `${baseName}.${EXTENSION[blob.type] ?? "jpg"}`, { type: blob.type }),
    width: canvas.width,
    height: canvas.height,
    trimmed: Boolean(box),
  };
}
