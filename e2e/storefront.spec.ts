import { expect, test } from "@playwright/test";
import { visible, watchConsole } from "./helpers";

test.describe("storefront", () => {
  test("home page shows categories and product shelves from the database", async ({ page }) => {
    const errors = watchConsole(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Shop by category" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Categories" }).getByRole("link")).not.toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Add .* to cart$/ }).first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("category page lists only that category and can be sorted by price", async ({ page }) => {
    await page.goto("/category/napkins");
    await expect(page.getByRole("heading", { level: 1, name: "Napkins" })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: /\d+ products?/ })).toBeVisible();

    await page.getByLabel("Sort by").selectOption("price-asc");
    await page.waitForURL(/sort=price-asc/);
    const prices = await visible(page.locator("main .price-tag")).allInnerTexts();
    const numbers = prices.map((text) => Number(text.replace(/[^\d.]/g, "")));
    expect(numbers.length).toBeGreaterThan(1);
    expect([...numbers].sort((a, b) => a - b)).toEqual(numbers);
  });

  test("search finds products and explains an empty result", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("searchbox", { name: "Search products" }).first().fill("wipes");
    await page.getByRole("searchbox", { name: "Search products" }).first().press("Enter");
    await page.waitForURL(/\/shop\?q=wipes/);
    await expect(visible(page.getByRole("link", { name: /Wet Wipes/ })).first()).toBeVisible();

    await page.goto("/shop?q=zzzznotaproduct");
    await expect(visible(page.getByText("Nothing on this shelf yet"))).toBeVisible();
  });

  test("price filter narrows the list", async ({ page }) => {
    await page.goto("/shop?max=150");
    await expect(page.getByRole("status").filter({ hasText: /\d+ products?/ })).toBeVisible();
    const prices = await visible(page.locator("main .price-tag")).allInnerTexts();
    expect(prices.length).toBeGreaterThan(0);
    for (const text of prices) expect(Number(text.replace(/[^\d.]/g, ""))).toBeLessThanOrEqual(150);
  });

  test("product page has price, details and structured data for search engines", async ({ page }) => {
    const errors = watchConsole(page);
    await page.goto("/product/tp-12");
    await expect(page.getByRole("heading", { level: 1, name: "Toilet Roll 3 Ply" })).toBeVisible();
    await expect(visible(page.locator("main .price-tag")).first()).toContainText("₹");
    await expect(page.getByRole("button", { name: /^Add .* to cart$/ }).first()).toBeVisible();

    const jsonLd = JSON.parse((await page.locator('script[type="application/ld+json"]').first().textContent()) ?? "{}");
    expect(jsonLd["@type"]).toBe("Product");
    expect(jsonLd.offers.priceCurrency).toBe("INR");
    await expect(page).toHaveTitle(/Toilet Roll 3 Ply/);
    expect(errors).toEqual([]);
  });

  test("unknown product shows the not-found page", async ({ page }) => {
    await page.goto("/product/this-product-does-not-exist");
    await expect(page.getByRole("heading", { name: "This page is not on our shelves" })).toBeVisible();
  });

  test("sitemap and robots are served", async ({ request }) => {
    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.ok()).toBeTruthy();
    expect(await sitemap.text()).toContain("/product/tp-12");
    const robots = await request.get("/robots.txt");
    expect(await robots.text()).toContain("Disallow: /admin");
  });

  test("pages have one main heading, a language and alt text on every image", async ({ page }) => {
    for (const path of ["/", "/shop", "/category/hanky", "/product/kt-4", "/cart", "/login", "/register"]) {
      await page.goto(path);
      await expect(visible(page.locator("h1")), `one h1 on ${path}`).toHaveCount(1);
      await expect(page.locator("html")).toHaveAttribute("lang", "en-IN");
      const missingAlt = await page.locator("img:not([alt])").count();
      expect(missingAlt, `images without alt on ${path}`).toBe(0);
    }
  });

  test("mobile layout has a menu button and no sideways scrolling", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 760 });
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.getByRole("navigation", { name: "Menu" }).getByRole("link", { name: "All products" })).toBeVisible();
    await page.keyboard.press("Escape");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
