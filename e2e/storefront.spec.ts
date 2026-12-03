import { expect, test } from "@playwright/test";
import { visible, watchConsole } from "./helpers";

test.describe("storefront", () => {
  test("home page shows categories and product shelves from the database", async ({ page }) => {
    const errors = watchConsole(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Shop by category" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Categories" }).getByRole("link")).not.toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Add (?:to cart.*|.* to cart)$/ }).first()).toBeVisible();
    expect(errors).toEqual([]);
  });

  test("category page lists only that category and can be sorted by price", async ({ page }) => {
    await page.goto("/category/napkins");
    await expect(page.getByRole("heading", { level: 1, name: "Napkins" })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: /\d+ products?/ })).toBeVisible();

    await page.getByLabel("Sort by").selectOption("price-asc");
    await page.waitForURL(/sort=price-asc/);
    // The list is replaced after the address changes; wait until the new, sorted list is on screen.
    await expect
      .poll(async () => {
        const prices = await visible(page.locator("main .price-tag")).allInnerTexts();
        const numbers = prices.map((text) => Number(text.replace(/[^\d.]/g, "")));
        return numbers.length > 1 && [...numbers].sort((a, b) => a - b).join() === numbers.join();
      })
      .toBe(true);
  });

  test("search finds products and explains an empty result", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("combobox", { name: "Search products" }).first().fill("wipes");
    await page.getByRole("combobox", { name: "Search products" }).first().press("Enter");
    await page.waitForURL(/\/shop\?q=wipes/);
    await expect(visible(page.getByRole("link", { name: /Wet Wipes/ })).first()).toBeVisible();

    await page.goto("/shop?q=zzzznotaproduct");
    await expect(visible(page.getByText("Nothing on this shelf yet"))).toBeVisible();
  });

  test("the search box suggests products while typing, and the keyboard can pick one", async ({ page }) => {
    await page.goto("/");
    const box = visible(page.getByRole("combobox", { name: "Search products" }));
    await box.click();
    await box.pressSequentially("toilet");
    const list = visible(page.getByRole("listbox", { name: "Search suggestions" }));
    await expect(list.getByRole("option", { name: /Toilet Roll/ }).first()).toBeVisible();
    await expect(box).toHaveAttribute("aria-expanded", "true");
    await expect(list.getByRole("option", { name: /See all results for/ })).toBeVisible();

    await box.press("ArrowDown");
    await expect(box).toHaveAttribute("aria-activedescendant", /option-0/);
    await box.press("Escape");
    await expect(box).toHaveAttribute("aria-expanded", "false");

    await box.press("ArrowDown");
    await box.press("Enter");
    await page.waitForURL(/\/(product|category)\//);
  });

  test("all categories: the desktop menu and the categories page list main categories", async ({ page }) => {
    await page.goto("/");
    const menu = page.getByRole("button", { name: "All categories" });
    await menu.click();
    await expect(menu).toHaveAttribute("aria-expanded", "true");
    const panel = page.locator("#all-categories-panel");
    await expect(panel.getByRole("link", { name: "Napkins" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();

    await page.goto("/categories");
    await expect(page.getByRole("heading", { level: 1, name: "All categories" })).toBeVisible();
    await page.getByRole("link", { name: /^Napkins/ }).first().click();
    await page.waitForURL("**/category/napkins");
  });

  test("product photos open full screen, and recently viewed products are remembered", async ({ page }) => {
    await page.goto("/product/tp-12");
    await page.getByRole("button", { name: /^Open photo 1 of \d+ full size$/ }).click();
    const viewer = page.getByRole("dialog", { name: /photos$/ });
    await expect(viewer).toBeVisible();
    await expect(viewer.getByText(/Photo 1 of \d+/)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(viewer).toBeHidden();

    // Look at a second product: the first one shows under "Recently viewed".
    await page.goto("/category/napkins");
    await visible(page.locator("main .pcard h3 a")).first().click();
    await page.waitForURL("**/product/**");
    const recent = page.getByRole("region", { name: "Recently viewed" });
    await expect(recent.getByRole("link", { name: /Toilet Roll 3 Ply/ })).toBeVisible();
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
    await expect(page.getByRole("button", { name: /^Add (?:to cart.*|.* to cart)$/ }).first()).toBeVisible();

    const jsonLd = JSON.parse((await page.locator('script[type="application/ld+json"]').first().textContent()) ?? "{}");
    expect(jsonLd["@type"]).toBe("Product");
    expect(jsonLd.offers.priceCurrency).toBe("INR");
    await expect(page).toHaveTitle(/Toilet Roll 3 Ply/);
    expect(errors).toEqual([]);
  });

  test("a product with several sizes has one card, and its page lets the shopper switch size", async ({ page }) => {
    await page.goto("/category/toilet-paper");
    const card = visible(page.locator("main .pcard").filter({ has: page.getByRole("link", { name: "Selpak Toilet Roll 3 Ply", exact: true }) }));
    await expect(card).toHaveCount(1);
    await expect(card).toContainText(/more sizes/);

    await page.goto("/product/tp-12");
    const sizes = page.getByRole("navigation", { name: "Choose a size" });
    await expect(sizes.getByRole("link", { name: /^12 rolls/ })).toHaveAttribute("aria-current", "page");
    // Locally, `next start` can serve an unfinished page when one product page links to another right
    // after the catalogue cache was cleared by an earlier test (Vercel does not). So the size link is
    // checked and then opened as a fresh page.
    const bigger = sizes.getByRole("link", { name: /^24 rolls/ });
    await expect(bigger).toHaveAttribute("href", "/product/tp-24");
    await page.goto("/product/tp-24");
    await expect(page.getByRole("heading", { level: 1, name: "Toilet Roll 3 Ply" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Choose a size" }).getByRole("link", { name: /^24 rolls/ })).toHaveAttribute("aria-current", "page");
  });

  test("unknown product shows the not-found page", async ({ page }) => {
    await page.goto("/product/this-product-does-not-exist");
    await expect(page.getByRole("heading", { name: "This page is not on our shelves" })).toBeVisible();
  });

  test("policy pages open from the footer, and a new empty category says products are coming", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("navigation", { name: "Help" }).getByRole("link", { name: "Shipping policy" }).click();
    await page.waitForURL("**/policies/shipping");
    await expect(page.getByRole("heading", { level: 1, name: "Shipping policy" })).toBeVisible();
    await expect(visible(page.getByRole("heading", { name: "Delivery charges" }))).toBeVisible();
    await page.getByRole("navigation", { name: "Policies" }).getByRole("link", { name: "Returns & refunds" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Returns & refunds" })).toBeVisible();

    await page.goto("/category/laundry-care");
    await expect(page.getByRole("heading", { level: 1, name: "Laundry Care" })).toBeVisible();
    await expect(visible(page.getByText("Products are coming soon"))).toBeVisible();
  });

  test("the logo is shown in the header and links home", async ({ page }) => {
    await page.goto("/shop");
    const logo = page.getByRole("banner").getByRole("img").first();
    await expect(logo).toBeVisible();
    expect(await logo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await page.getByRole("banner").getByRole("link").first().click();
    await page.waitForURL((url) => url.pathname === "/");
  });

  test("sitemap and robots are served", async ({ request }) => {
    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.ok()).toBeTruthy();
    expect(await sitemap.text()).toContain("/product/tp-12");
    const robots = await request.get("/robots.txt");
    // robots.txt is public, so it must not point anyone to the admin panel
    expect(await robots.text()).toContain("Disallow: /account");
    expect(await robots.text()).not.toContain("admin");
  });

  test("pages have one main heading, a language and alt text on every image", async ({ page }) => {
    for (const path of ["/", "/shop", "/category/hanky", "/product/kt-4", "/cart", "/login", "/register", "/contact", "/policies/privacy"]) {
      await page.goto(path);
      await expect(visible(page.locator("h1")), `one h1 on ${path}`).toHaveCount(1);
      await expect(page.locator("html")).toHaveAttribute("lang", "en-IN");
      const missingAlt = await page.locator("img:not([alt])").count();
      expect(missingAlt, `images without alt on ${path}`).toBe(0);
    }
  });

  test("mobile layout has the bottom bar and category tabs, and no sideways scrolling", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 760 });
    await page.goto("/");
    const bottomBar = page.getByRole("navigation", { name: "Quick links" });
    await expect(bottomBar.getByRole("link", { name: "Home" })).toBeVisible();
    for (const name of ["Categories", "Wishlist", "Cart", "Account"]) await expect(bottomBar.getByRole("link", { name })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Categories" }).getByRole("link", { name: "All products" })).toBeVisible();
    await bottomBar.getByRole("link", { name: "Categories" }).click();
    await page.waitForURL("**/categories");
    await expect(page.getByRole("heading", { level: 1, name: "All categories" })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
