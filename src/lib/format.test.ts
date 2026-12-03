import { describe, expect, it } from "vitest";
import { daysAgoIso, discountPercent, formatDate, formatDateTime, formatPrice, imageUrl, productTitle, slugify } from "./format";

describe("formatPrice", () => {
  it("shows whole rupees without paise, with Indian grouping", () => {
    expect(formatPrice(1040)).toBe("₹1,040");
    expect(formatPrice(125000)).toBe("₹1,25,000");
    expect(formatPrice(0)).toBe("₹0");
  });

  it("shows paise only when the amount has them", () => {
    expect(formatPrice(99.5)).toBe("₹99.50");
  });
});

describe("discountPercent", () => {
  it("rounds the discount to a whole percent", () => {
    expect(discountPercent(100, 80)).toBe(20);
    expect(discountPercent(360, 299)).toBe(17);
  });

  it("is 0 when there is no real discount", () => {
    expect(discountPercent(100, 100)).toBe(0);
    expect(discountPercent(100, 120)).toBe(0);
    expect(discountPercent(0, 0)).toBe(0);
    expect(discountPercent(Number.NaN, 50)).toBe(0);
  });
});

describe("imageUrl", () => {
  it("uses the placeholder when there is no image", () => {
    expect(imageUrl(null)).toBe("/placeholder.svg");
    expect(imageUrl(undefined)).toBe("/placeholder.svg");
    expect(imageUrl("")).toBe("/placeholder.svg");
  });

  it("keeps site files and Supabase Storage links, and rejects external URLs", () => {
    expect(imageUrl("/seed/tp-12.png")).toBe("/seed/tp-12.png");
    expect(imageUrl("https://unit-test.invalid/storage/v1/object/public/product-images/a.png")).toBe(
      "https://unit-test.invalid/storage/v1/object/public/product-images/a.png",
    );
    expect(imageUrl("https://example.com/a.png")).toBe("/placeholder.svg");
    expect(imageUrl("//example.com/a.png")).toBe("/placeholder.svg");
  });

  it("points uploaded files at Supabase Storage", () => {
    expect(imageUrl("abc/photo.webp")).toBe("https://unit-test.invalid/storage/v1/object/public/product-images/abc/photo.webp");
  });
});

describe("dates", () => {
  // 18:30 UTC on 31 Dec is already 1 Jan in India: the store shows Indian time everywhere.
  const iso = "2026-12-31T18:30:00.000Z";

  it("formats dates in Indian time", () => {
    expect(formatDate(iso)).toBe("1 Jan 2027");
  });

  it("formats date and time in Indian time", () => {
    const text = formatDateTime(iso);
    expect(text).toContain("1 Jan 2027");
    expect(text).toMatch(/12:00/);
  });

  it("daysAgoIso goes back whole days from now", () => {
    const sevenDays = 7 * 24 * 60 * 60 * 1000;
    const difference = Date.now() - new Date(daysAgoIso(7)).getTime();
    expect(Math.abs(difference - sevenDays)).toBeLessThan(5000);
  });
});

describe("productTitle", () => {
  it("adds the size when there is one", () => {
    expect(productTitle("Toilet Roll 3 Ply", "12 rolls")).toBe("Toilet Roll 3 Ply, 12 rolls");
    expect(productTitle("Toilet Roll 3 Ply")).toBe("Toilet Roll 3 Ply");
    expect(productTitle("Toilet Roll 3 Ply", null)).toBe("Toilet Roll 3 Ply");
    expect(productTitle("Toilet Roll 3 Ply", "")).toBe("Toilet Roll 3 Ply");
  });
});

describe("slugify", () => {
  it("makes a URL-safe slug", () => {
    expect(slugify("Dish Wash Gel 500ml")).toBe("dish-wash-gel-500ml");
    expect(slugify("  Kitchen & Dining!! ")).toBe("kitchen-dining");
    expect(slugify("---")).toBe("");
  });

  it("limits the length to 80", () => {
    expect(slugify("a".repeat(200))).toHaveLength(80);
  });

  it("gives an empty slug for names with no English letters or digits (the caller then uses a fallback)", () => {
    expect(slugify("साबुन")).toBe("");
  });

  // Known gap: an accented letter becomes a dash, so "Café Crème" gives "cafe-cre-me" today.
  it.todo("drops accents without adding a dash: 'Café Crème' should give 'cafe-creme'");
});
