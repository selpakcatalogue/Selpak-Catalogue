import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { ADMIN, CUSTOMER, emptyCart, ensureAddress, signIn, visible, watchConsole } from "./helpers";

const stamp = Date.now().toString().slice(-6);
const CATEGORY = `Test Aisle ${stamp}`;
const PRODUCT = `Test Floor Cleaner ${stamp}`;
const PHOTO = join(process.cwd(), "public", "seed", "kt-2.png");

test.describe.serial("admin panel", () => {
  test("customers and signed-out visitors cannot open the admin panel", async ({ page }) => {
    await page.goto("/admin");
    await page.waitForURL(/\/login\?next=%2Fadmin/);

    await signIn(page, CUSTOMER);
    await page.goto("/admin/products");
    await page.waitForURL("**/account");
    await expect(page.getByRole("heading", { name: "Your profile" })).toBeVisible();
  });

  test("the client adds a category and a product with a photo, and shoppers see them straight away", async ({ page, browser }) => {
    const errors = watchConsole(page);
    await signIn(page, ADMIN, "/admin");
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();

    // New category
    await page.goto("/admin/categories");
    const newCategory = page.locator('section[aria-labelledby="new-category"]');
    await newCategory.getByLabel("Category name").fill(CATEGORY);
    await newCategory.getByLabel("Short description").fill("Created by the automatic test");
    await newCategory.getByRole("button", { name: "Add category" }).click();
    await expect(page.locator("summary", { hasText: CATEGORY })).toBeVisible();

    // New product, discounted, with a photo
    await page.goto("/admin/products/new");
    await page.getByLabel("Product name").fill(PRODUCT);
    await page.getByLabel("Category").selectOption({ label: CATEGORY });
    await page.getByLabel("Brand").fill("TestBrand");
    await page.getByLabel("Pack size").fill("1 litre");
    await page.getByLabel("MRP (₹)").fill("200");
    await page.getByLabel("Selling price (₹)").fill("150");
    await expect(page.getByText("Customers see 25% off.")).toBeVisible();
    await page.getByRole("spinbutton", { name: "Stock" }).fill("4");
    await page.getByLabel("Add photos").setInputFiles(PHOTO);
    await page.getByRole("button", { name: "Add product" }).click();
    await page.waitForURL(/\/admin\/products\/\d+\?saved=1/);
    await expect(page.locator('section[aria-labelledby="photos-heading"] li')).toHaveCount(1);

    // A shopper in a separate, signed-out browser sees it without any rebuild
    const shopper = await (await browser.newContext()).newPage();
    await shopper.goto("/");
    const menuLink = shopper.getByRole("navigation", { name: "Categories" }).getByRole("link", { name: CATEGORY });
    await expect(menuLink).toBeVisible();
    await menuLink.click();
    await expect(shopper.getByRole("heading", { level: 1, name: CATEGORY })).toBeVisible();
    await visible(shopper.getByRole("link", { name: PRODUCT })).first().click();
    await expect(shopper.getByRole("heading", { level: 1, name: PRODUCT })).toBeVisible();
    await expect(visible(shopper.locator("main"))).toContainText("25% off");
    await expect(visible(shopper.locator("main"))).toContainText("Only 4 left in stock");
    await expect(visible(shopper.locator("main img")).first()).toHaveAttribute("src", /supabase\.co/);

    // Admin hides it; the shopper can no longer open it
    const productUrl = shopper.url();
    await visible(page.getByRole("checkbox", { name: /^On sale/ })).uncheck();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Product saved. It is hidden from the store.")).toBeVisible();
    // The store's cache is refreshed right after the save; allow a few seconds for it to reach other visitors.
    await expect
      .poll(
        async () => {
          await shopper.goto(productUrl);
          return shopper.getByRole("heading", { name: "This page is not on our shelves" }).isVisible();
        },
        { timeout: 15_000, intervals: [500, 1000, 2000] },
      )
      .toBe(true);
    await shopper.context().close();

    // Validation: selling price above MRP is refused
    await visible(page.getByLabel("Selling price (₹)")).fill("999");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Selling price cannot be more than MRP.")).toBeVisible();

    // Clean up through the same screens the client uses
    await page.getByRole("button", { name: "Delete product" }).click();
    await page.getByRole("button", { name: "Yes, delete it" }).click();
    await page.waitForURL("**/admin/products?deleted=1");

    await page.goto("/admin/categories");
    const row = visible(page.locator("li", { has: page.locator("summary", { hasText: CATEGORY }) }));
    await row.locator("summary").click();
    await row.getByRole("button", { name: "Delete category" }).click();
    await row.getByRole("button", { name: "Yes, delete it" }).click();
    await expect(page.locator("summary", { hasText: CATEGORY })).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("a message from the Contact page reaches Admin → Messages", async ({ page, browser }) => {
    const text = `Automatic test message ${stamp}`;

    // A signed-out shopper writes in
    const shopper = await (await browser.newContext()).newPage();
    await shopper.goto("/contact");
    await expect(shopper.getByRole("heading", { level: 1, name: "Contact us" })).toBeVisible();
    await shopper.getByRole("button", { name: "Send message" }).click();
    await expect(shopper.getByText("Enter your name.")).toBeVisible();
    await expect(shopper.getByText("Enter a 10-digit mobile number.")).toBeVisible();
    await shopper.getByLabel("Name").fill("Test Shopper");
    await shopper.getByLabel("Mobile number").fill("9876543210");
    await shopper.getByLabel("Topic").selectOption("Product question");
    await shopper.getByLabel("Message").fill(text);
    await shopper.getByRole("button", { name: "Send message" }).click();
    await expect(shopper.getByRole("heading", { name: "Message sent" })).toBeVisible();
    await shopper.context().close();

    // Staff see it, tick it off and delete it
    await signIn(page, ADMIN, "/admin");
    await page.goto("/admin/messages");
    const item = visible(page.locator("li", { hasText: text }));
    await expect(item).toBeVisible();
    await expect(item).toContainText("Product question");
    await item.getByRole("button", { name: /Mark as done/ }).click();
    await expect(item.getByRole("button", { name: /Mark as not done/ })).toBeVisible();
    await item.getByRole("button", { name: "Delete message" }).click();
    await item.getByRole("button", { name: "Yes, delete it" }).click();
    await expect(page.locator("li", { hasText: text })).toHaveCount(0);
  });

  test("a category that still has products cannot be deleted", async ({ page }) => {
    await signIn(page, ADMIN, "/admin");
    await page.goto("/admin/categories");
    const row = visible(page.locator("li", { has: page.locator("summary", { hasText: "Napkins" }) }));
    await row.locator("summary").click();
    await row.getByRole("button", { name: "Delete category" }).click();
    await row.getByRole("button", { name: "Yes, delete it" }).click();
    await expect(row.getByText(/This category still has \d+ products/)).toBeVisible();
  });

  test("an admin can open a cancelled order and delete it; nothing else can be deleted", async ({ page, browser }) => {
    // A customer places an order and cancels it
    const shopper = await (await browser.newContext()).newPage();
    await signIn(shopper, CUSTOMER);
    await emptyCart(shopper);
    await shopper.goto("/product/nap-dinner-50");
    await shopper.getByRole("button", { name: /^Add .* to cart$/ }).first().click();
    await expect(shopper.getByText(/^Added to cart/)).toBeVisible();
    await shopper.goto("/cart");
    await shopper.getByRole("link", { name: "Go to checkout" }).click();
    await shopper.waitForURL("**/checkout");
    await ensureAddress(shopper);
    await shopper.getByRole("radio", { name: /Cash on delivery/ }).check();
    await shopper.getByRole("button", { name: /Place order for/ }).click();
    await shopper.waitForURL(/\/account\/orders\/\d+\?placed=1/);
    const orderId = shopper.url().match(/orders\/(\d+)/)![1];

    // While the order is still open, the admin gets no delete button
    await signIn(page, ADMIN, "/admin");
    await page.goto(`/admin/orders/${orderId}`);
    await expect(page.getByRole("heading", { name: "Items to pack" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Delete order" })).toHaveCount(0);

    await shopper.getByRole("button", { name: "Cancel order" }).click();
    await shopper.getByRole("button", { name: "Yes, cancel order" }).click();
    await expect(shopper.getByText("Cancelled", { exact: true }).first()).toBeVisible();

    // Once it is cancelled, "delete" moves it to Deleted orders (the bin). Nothing is destroyed yet.
    await page.goto(`/admin/orders/${orderId}`);
    await expect(page.getByText(/can no longer be changed/)).toBeVisible();
    await page.getByRole("button", { name: "Delete order" }).click();
    await page.getByRole("button", { name: "Yes, delete it" }).click();
    await page.waitForURL(/\/admin\/orders\/deleted\?moved=1/);
    const inBin = () => visible(page.locator("li", { has: page.locator(`a[href="/admin/orders/${orderId}"]`) }));
    await expect(inBin()).toBeVisible();

    // The customer no longer sees an order that is in the bin
    await shopper.goto(`/account/orders/${orderId}`);
    await expect(shopper.getByRole("heading", { name: "This page is not on our shelves" })).toBeVisible();

    // Put it back: it leaves the bin and the customer sees it again
    await inBin().getByRole("button", { name: /^Put back/ }).click();
    await expect(inBin()).toHaveCount(0);
    await shopper.goto(`/account/orders/${orderId}`);
    await expect(shopper.getByText("Cancelled", { exact: true }).first()).toBeVisible();
    await shopper.context().close();

    // Delete it again, then for good: the wrong password is refused, the right one works
    await page.goto(`/admin/orders/${orderId}`);
    await page.getByRole("button", { name: "Delete order" }).click();
    await page.getByRole("button", { name: "Yes, delete it" }).click();
    await page.waitForURL(/\/admin\/orders\/deleted\?moved=1/);
    await inBin().getByRole("button", { name: "Delete for good" }).click();
    await inBin().getByLabel("Type your admin password to confirm").fill("definitely-not-the-password");
    await inBin().getByRole("button", { name: "Delete for good" }).click();
    await expect(inBin().getByText("That password is not correct.")).toBeVisible();
    await expect(inBin()).toBeVisible();

    await inBin().getByLabel("Type your admin password to confirm").fill(ADMIN.password);
    await inBin().getByRole("button", { name: "Delete for good" }).click();
    await expect(inBin()).toHaveCount(0);
    await page.goto(`/admin/orders/${orderId}`);
    await expect(page.getByRole("heading", { name: "This page is not on our shelves" })).toBeVisible();
  });

  test("orders can be filtered, and store settings are for admins", async ({ page }) => {
    await signIn(page, ADMIN, "/admin");
    await page.goto("/admin/orders?status=cancelled");
    await expect(page.getByRole("heading", { name: "Orders" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Filter orders" }).getByRole("link", { name: "Cancelled" })).toHaveAttribute("aria-current", "page");

    await page.goto("/admin/settings");
    await expect(page.getByLabel("Store name")).toHaveValue(/.+/);
    await page.getByLabel("Delivery charge (₹)").fill("-5");
    await page.getByRole("button", { name: "Save settings" }).click();
    await expect(page.getByText("Delivery charge cannot be less than 0.")).toBeVisible();
  });
});
