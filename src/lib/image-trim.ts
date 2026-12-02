/**
 * Finds the part of a product photo that is not plain background, so every photo can be
 * cropped to its product and look the same size on the shelves.
 *
 * Works on raw RGBA pixels (canvas ImageData), so it runs in the browser and in tests alike.
 */
export interface ContentBox {
  x: number;
  y: number;
  width: number;
  height: number;
  /** The plain background that was found, or null when the background is see-through. */
  background: [number, number, number] | null;
}

export interface TrimOptions {
  /** How far a colour channel may differ from the background and still count as background (0-255). */
  tolerance?: number;
  /** The share of a row or column that may be stray specks and still count as empty. */
  speckShare?: number;
  /** A crop smaller than this share of a side is not trusted. */
  minShare?: number;
}

const SEE_THROUGH = 16;

/**
 * Returns the box around the product, or null when the photo should be left as it is:
 * the corners are not one plain colour, there is nothing to cut, or the result would be tiny.
 */
export function findContentBox(data: Uint8ClampedArray, width: number, height: number, options: TrimOptions = {}): ContentBox | null {
  const tolerance = options.tolerance ?? 18;
  const speckShare = options.speckShare ?? 0.004;
  const minShare = options.minShare ?? 0.15;
  if (width < 8 || height < 8 || data.length < width * height * 4) return null;

  const at = (x: number, y: number) => (y * width + x) * 4;
  const corners = [at(0, 0), at(width - 1, 0), at(0, height - 1), at(width - 1, height - 1)];
  const clear = corners.map((i) => data[i + 3] < SEE_THROUGH);

  let background: [number, number, number] | null;
  if (clear.every(Boolean)) {
    background = null;
  } else if (clear.some(Boolean)) {
    return null; // some corners see-through, some not: not a plain background
  } else {
    const [a, ...rest] = corners;
    for (const i of rest) {
      if (Math.abs(data[i] - data[a]) > tolerance || Math.abs(data[i + 1] - data[a + 1]) > tolerance || Math.abs(data[i + 2] - data[a + 2]) > tolerance) {
        return null; // the corners disagree: a real scene, leave it alone
      }
    }
    background = [
      Math.round(corners.reduce((sum, i) => sum + data[i], 0) / 4),
      Math.round(corners.reduce((sum, i) => sum + data[i + 1], 0) / 4),
      Math.round(corners.reduce((sum, i) => sum + data[i + 2], 0) / 4),
    ];
  }

  const isContent = (i: number): boolean => {
    if (data[i + 3] < SEE_THROUGH) return false;
    if (!background) return true;
    return Math.abs(data[i] - background[0]) > tolerance || Math.abs(data[i + 1] - background[1]) > tolerance || Math.abs(data[i + 2] - background[2]) > tolerance;
  };

  const rowSpecks = Math.floor(width * speckShare);
  const rowHasContent = (y: number): boolean => {
    let count = 0;
    for (let x = 0, i = at(0, y); x < width; x += 1, i += 4) {
      if (isContent(i) && ++count > rowSpecks) return true;
    }
    return false;
  };

  let top = 0;
  while (top < height && !rowHasContent(top)) top += 1;
  if (top === height) return null; // a blank picture
  let bottom = height - 1;
  while (bottom > top && !rowHasContent(bottom)) bottom -= 1;

  const columnSpecks = Math.floor((bottom - top + 1) * speckShare);
  const columnHasContent = (x: number): boolean => {
    let count = 0;
    for (let y = top; y <= bottom; y += 1) {
      if (isContent(at(x, y)) && ++count > columnSpecks) return true;
    }
    return false;
  };

  let left = 0;
  while (left < width && !columnHasContent(left)) left += 1;
  let right = width - 1;
  while (right > left && !columnHasContent(right)) right -= 1;

  const boxWidth = right - left + 1;
  const boxHeight = bottom - top + 1;
  if (boxWidth < width * minShare || boxHeight < height * minShare) return null;
  if (boxWidth === width && boxHeight === height) return null; // nothing to cut
  return { x: left, y: top, width: boxWidth, height: boxHeight, background };
}

/** Width and height after shrinking to fit inside a square of `max` pixels. Never enlarges. */
export function fitInside(width: number, height: number, max: number): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** "1.4 MB", "320 KB". */
export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
