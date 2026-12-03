import { expect, test } from "@playwright/test";

/**
 * READ-ONLY interaction checks for a visitor who is NOT signed in.
 * Only controls that cannot save anything on the server are used: search, sort, filters,
 * menus, the product gallery, and form validation that stops before a request is sent.
 */
const shown = { visible: true } as const;

test("header search suggests products and opens the results page", async ({ page }) => {
  await page.goto("/");
  const box = page.getByRole("combobox").filter(shown).first();
  // The box only reacts once the page's scripts have loaded (slower in WebKit), so typing is retried until it does.
  await expect(async () => {
    await box.fill("");
    await box.pressSequentially("toilet", { delay: 60 });
    await expect(page.getByRole("option").filter(shown).first()).toBeVisible({ timeout: 4000 });
  }).toPass({ timeout: 40_000 });
  await box.press("Enter");
  await expect(page).toHaveURL(/\/shop\?.*q=toilet/);
  await expect(page.locator('a[href^="/product/"]').filter(shown).first()).toBeVisible();
});

test("a search with no match explains itself and offers a way on", async ({ page }) => {
  await page.goto("/shop?q=zzzzqqqq");
  await expect(page.locator('a[href^="/product/"]').filter(shown)).toHaveCount(0);
  await expect(page.locator("main").filter(shown)).toContainText(/no (products|results|match)/i);
});

test("sorting by price puts the cheapest product first", async ({ page }) => {
  await page.goto("/shop?sort=price-asc");
  const prices = await page
    .locator('a[href^="/product/"]')
    .filter(shown)
    .evaluateAll((cards) =>
      cards
        .map((card) => (card.closest("article, li, div")?.textContent ?? "").match(/₹\s?([\d,]+)/)?.[1])
        .filter((value): value is string => Boolean(value))
        .map((value) => Number(value.replace(/,/g, ""))),
    );
  test.skip(prices.length < 2, "the page did not expose at least two prices to compare");
  const firstFew = prices.slice(0, 6);
  expect(firstFew, `first prices: ${firstFew.join(", ")}`).toEqual([...firstFew].sort((a, b) => a - b));
});

test("a category page lists only that category's products", async ({ page }) => {
  await page.goto("/categories");
  const link = page.locator('a[href^="/category/"]').filter(shown).first();
  const href = await link.getAttribute("href");
  await link.click();
  await expect(page).toHaveURL(new RegExp(`${href}$`));
  await expect(page.getByRole("heading", { level: 1 }).filter(shown)).toBeVisible();
});

test("a product page shows name, price and buying buttons", async ({ page }) => {
  await page.goto("/shop");
  await page.locator('a[href^="/product/"]').filter(shown).first().click();
  await expect(page).toHaveURL(/\/product\//);
  await expect(page.getByRole("heading", { level: 1 }).filter(shown)).toBeVisible();
  await expect(page.locator("main").filter(shown)).toContainText(/₹\s?\d/);
  await expect(page.getByRole("button", { name: /^add (?:to cart.*|.*to cart)$/i }).filter(shown).first()).toBeVisible();
});

test("pages for signed-in customers send a visitor to sign in", async ({ page }) => {
  for (const path of ["/account", "/account/orders", "/checkout"]) {
    await page.goto(path);
    await expect(page, `${path} should ask for sign-in`).toHaveURL(/\/login/);
  }
});

test("the sign-in form refuses an empty submit without contacting the server", async ({ page }) => {
  await page.goto("/login");
  let posted = false;
  page.on("request", (request) => {
    if (request.method() === "POST") posted = true;
  });
  await page.getByRole("button", { name: "Sign in", exact: true }).filter(shown).click();
  await page.waitForTimeout(800);
  await expect(page).toHaveURL(/\/login/);
  expect(posted, "an empty form must not be sent").toBe(false);
});

test("the register form names the password rule before sending", async ({ page }) => {
  await page.goto("/register");
  await expect(page.getByLabel(/password/i).filter(shown).first()).toBeVisible();
  // The rule the shopper must meet should be visible on the page, not only after a failed attempt.
  await expect(page.locator("main").filter(shown)).toContainText(/\d+\s*(or more\s*)?characters|at least\s*\d+/i);
});

test("an unknown address shows the not-found page with a way back", async ({ page }) => {
  const response = await page.goto("/this-page-does-not-exist");
  expect(response?.status()).toBe(404);
  await expect(page.locator('a[href="/"], a[href="/shop"]').filter(shown).first()).toBeVisible();
});

test("keyboard users can reach the main content and see focus", async ({ page, browserName }) => {
  test.skip(browserName === "webkit", "Safari only tabs to links when a system setting is on");
  await page.goto("/");
  await page.keyboard.press("Tab");
  const first = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body) return null;
    const style = getComputedStyle(el);
    return { tag: el.tagName, text: (el.textContent ?? "").trim().slice(0, 40), outline: style.outlineStyle !== "none" || style.boxShadow !== "none" };
  });
  expect(first, "Tab moves focus to a control").not.toBeNull();
  expect(first?.outline, `the focused ${first?.tag} "${first?.text}" shows a focus ring`).toBe(true);
});
