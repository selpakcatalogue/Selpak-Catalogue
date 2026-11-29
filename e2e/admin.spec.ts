import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { ADMIN, adminUrl, CUSTOMER, emptyCart, ensureAddress, SEPARATE_ADMIN, signIn, signInAdmin, STAFF, visible, watchConsole } from "./helpers";

const stamp = Date.now().toString().slice(-6);
const CATEGORY = `Test Aisle ${stamp}`;
const PRODUCT = `Test Floor Cleaner ${stamp}`;
const PHOTO = join(process.cwd(), "public", "seed", "kt-2.png");

test.describe.serial("admin panel", () => {
  test("the store has no admin panel, and customers cannot open the admin panel", async ({ page }) => {
    if (SEPARATE_ADMIN) {
      // The store's address does not even show that an admin panel exists
      for (const path of ["/admin", "/admin/login", "/admin/dashboard"]) {
        const response = await page.goto(path);
        expect(response?.status(), path).toBe(404);
        await expect(page.getByRole("heading", { name: "This page is not on our shelves" })).toBeVisible();
      }
      expect(await (await page.request.get("/robots.txt")).text()).not.toContain("admin");
      // The admin address shows nothing but the admin panel; its home is the sign-in page
      expect((await page.goto(adminUrl("/shop")))?.status()).toBe(404);
      await page.goto(adminUrl("/"));
      await page.waitForURL(/\/admin\/login/);
    }

    // Signed out: the admin panel has its own sign-in page
    await page.goto(adminUrl("/admin"));
    await page.waitForURL(/\/admin\/login\?next=%2Fadmin/);
    await expect(page.getByRole("heading", { name: "Admin sign in" })).toBeVisible();
    await page.waitForLoadState("networkidle");

    // A customer's password is accepted, but the panel stays closed
    await page.getByLabel("Email").fill(CUSTOMER.email);
    await page.getByLabel("Password", { exact: true }).fill(CUSTOMER.password);
    await page.getByRole("button", { name: "Sign in to admin" }).click();
    await expect(page.getByText("This account does not have admin access.")).toBeVisible();

    if (!SEPARATE_ADMIN) {
      // Same address for both: a customer signed in on the shop is turned back at the admin pages
      await signIn(page, CUSTOMER);
      await page.goto(adminUrl("/admin/products"));
      await page.waitForURL(/\/admin\/login\?denied=1/);
      await expect(page.getByText(/not an admin or staff account/)).toBeVisible();
    }
  });

  test("the client adds a category and a product with a photo, and shoppers see them straight away", async ({ page, browser }) => {
    const errors = watchConsole(page);
    await signInAdmin(page, ADMIN);
    await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();

    // New category
    await page.goto(adminUrl("/admin/categories"));
    const newCategory = page.locator('section[aria-labelledby="new-category"]');
    await newCategory.getByLabel("Category name").fill(CATEGORY);
    await newCategory.getByLabel("Short description").fill("Created by the automatic test");
    await newCategory.getByRole("button", { name: "Add category" }).click();
    await expect(page.locator("summary", { hasText: CATEGORY })).toBeVisible();

    // New product, discounted, with a photo
    await page.goto(adminUrl("/admin/products/new"));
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

    // Clean up through the same screens the client uses: Recycle Bin, then delete for good
    const productId = page.url().match(/products\/(\d+)/)![1];
    await page.getByRole("button", { name: "Delete product" }).click();
    await page.getByRole("button", { name: "Move to Recycle Bin" }).click();
    await expect(page.getByText(/This product is in the Recycle Bin/)).toBeVisible();

    await page.goto(adminUrl("/admin/categories"));
    const row = visible(page.locator("li", { has: page.locator("summary", { hasText: CATEGORY }) }));
    await row.locator("summary").click();
    await row.getByRole("button", { name: "Delete category" }).click();
    await row.getByRole("button", { name: "Move to Recycle Bin" }).click();
    await expect(page.locator("summary", { hasText: CATEGORY })).toHaveCount(0);

    await page.goto(adminUrl("/admin/recycle-bin"));
    for (const label of [`${PRODUCT}, 1 litre`, CATEGORY]) {
      const item = visible(page.locator("li", { hasText: label }));
      await item.getByRole("button", { name: /^Delete for good/ }).click();
      await item.getByLabel("Type your admin password to confirm").fill(ADMIN.password);
      await item.getByRole("button", { name: "Delete for good" }).click();
      await expect(page.locator("li", { hasText: label })).toHaveCount(0);
    }
    await page.goto(adminUrl(`/admin/products/${productId}`));
    await expect(page.getByRole("heading", { name: "This page is not on our shelves" })).toBeVisible();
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
    await signInAdmin(page, ADMIN);
    await page.goto(adminUrl("/admin/messages"));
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
    await signInAdmin(page, ADMIN);
    await page.goto(adminUrl("/admin/categories"));
    const row = visible(page.locator("li", { has: page.locator("summary", { hasText: "Napkins" }) }));
    await row.locator("summary").click();
    await row.getByRole("button", { name: "Delete category" }).click();
    await row.getByRole("button", { name: "Move to Recycle Bin" }).click();
    await expect(row.getByText(/This category still has \d+ products/)).toBeVisible();
  });


  test("a subcategory sits under a main category, and shoppers find its products on both pages", async ({ page, browser }) => {
    const MAIN = `Test Main ${stamp}`;
    const SUB = `Test Sub ${stamp}`;
    const ITEM = `Test Sponge ${stamp}`;
    const row = (name: string) =>
      visible(page.locator("li", { has: page.locator("summary span.font-semibold", { hasText: new RegExp(`^${name}$`) }) }));

    await signInAdmin(page, ADMIN);
    await page.goto(adminUrl("/admin/categories"));
    const newCategory = page.locator('section[aria-labelledby="new-category"]');
    await newCategory.getByLabel("Category name").fill(MAIN);
    await newCategory.getByRole("button", { name: "Add category" }).click();
    await expect(row(MAIN)).toBeVisible();
    await newCategory.getByLabel("Category name").fill(SUB);
    await newCategory.getByLabel("Place under").selectOption({ label: MAIN });
    await newCategory.getByRole("button", { name: "Add category" }).click();
    await expect(row(SUB).locator("summary")).toContainText(`Subcategory of ${MAIN}`);

    // A product in the subcategory
    await page.goto(adminUrl("/admin/products/new"));
    await page.getByLabel("Product name").fill(ITEM);
    await page.getByLabel("Category").selectOption({ label: `${MAIN} › ${SUB}` });
    await page.getByLabel("Pack size").fill("1 piece");
    await page.getByLabel("MRP (₹)").fill("100");
    await page.getByLabel("Selling price (₹)").fill("90");
    await page.getByRole("spinbutton", { name: "Stock" }).fill("10");
    await page.getByRole("button", { name: "Add product" }).click();
    await page.waitForURL(/\/admin\/products\/\d+\?saved=1/);
    const productPath = page.url(); // the admin page, on the admin address

    // Shoppers: the main category page lists the subcategory's product and links to the subcategory
    const shopper = await (await browser.newContext()).newPage();
    await shopper.goto("/");
    await shopper.getByRole("navigation", { name: "Categories" }).getByRole("link", { name: MAIN, exact: true }).click();
    await expect(shopper.getByRole("heading", { level: 1, name: MAIN })).toBeVisible();
    await expect(visible(shopper.getByRole("link", { name: ITEM })).first()).toBeVisible();
    const chips = shopper.getByRole("navigation", { name: `${MAIN} subcategories` });
    await chips.getByRole("link", { name: SUB }).click();
    await expect(shopper.getByRole("heading", { level: 1, name: SUB })).toBeVisible();
    await expect(shopper.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: MAIN })).toBeVisible();
    await expect(visible(shopper.getByRole("link", { name: ITEM })).first()).toBeVisible();
    await shopper.context().close();

    // A main category with a subcategory cannot be deleted
    await page.goto(adminUrl("/admin/categories"));
    await row(MAIN).locator("summary").click();
    await row(MAIN).getByRole("button", { name: "Delete category" }).click();
    await row(MAIN).getByRole("button", { name: "Move to Recycle Bin" }).click();
    await expect(row(MAIN).getByText(/This category still has 1 subcategory/)).toBeVisible();

    // Clean up: product, then subcategory, then main category to the bin, and delete them for good
    await page.goto(productPath);
    await page.getByRole("button", { name: "Delete product" }).click();
    await page.getByRole("button", { name: "Move to Recycle Bin" }).click();
    await expect(page.getByText(/This product is in the Recycle Bin/)).toBeVisible();
    for (const name of [SUB, MAIN]) {
      await page.goto(adminUrl("/admin/categories"));
      await row(name).locator("summary").click();
      await row(name).getByRole("button", { name: "Delete category" }).click();
      await row(name).getByRole("button", { name: "Move to Recycle Bin" }).click();
      // The list refreshes without the binned category.
      await expect(row(name)).toHaveCount(0);
    }
    await page.goto(adminUrl("/admin/recycle-bin"));
    for (const label of [`${ITEM}, 1 piece`, SUB, MAIN]) {
      const item = visible(page.locator("li", { hasText: label }));
      await item.getByRole("button", { name: /^Delete for good/ }).click();
      await item.getByLabel("Type your admin password to confirm").fill(ADMIN.password);
      await item.getByRole("button", { name: "Delete for good" }).click();
      await expect(page.locator("li", { hasText: label })).toHaveCount(0);
    }
  });

  test("the products list has filters, pages and changes to many at once, and Inventory adds stock", async ({ page }) => {
    const CAT = `Test Bulk Aisle ${stamp}`;
    const ITEMS = [`Test Bulk Item A ${stamp}`, `Test Bulk Item B ${stamp}`];
    const row = (name: string) => visible(page.locator("tr", { hasText: name }));

    await signInAdmin(page, ADMIN);

    // Pages: the full list is longer than one page
    await page.goto(adminUrl("/admin/products"));
    const pages = page.getByRole("navigation", { name: "Pages of products" });
    await expect(pages.getByText(/^Page 1 of \d+$/)).toBeVisible();
    await pages.getByRole("link", { name: "Next" }).click();
    await expect(pages.getByText(/^Page 2 of \d+$/)).toBeVisible();

    // Two products in a new category: one sold out, one with plenty
    await page.goto(adminUrl("/admin/categories"));
    const newCategory = page.locator('section[aria-labelledby="new-category"]');
    await newCategory.getByLabel("Category name").fill(CAT);
    await newCategory.getByRole("button", { name: "Add category" }).click();
    await expect(page.locator("summary", { hasText: CAT })).toBeVisible();
    for (const [name, stock] of [[ITEMS[0], "0"], [ITEMS[1], "900"]]) {
      await page.goto(adminUrl("/admin/products/new"));
      await page.getByLabel("Product name").fill(name);
      await page.getByLabel("Category").selectOption({ label: CAT });
      await page.getByLabel("MRP (₹)").fill("50");
      await page.getByLabel("Selling price (₹)").fill("40");
      await page.getByRole("spinbutton", { name: "Stock" }).fill(stock);
      await page.getByRole("button", { name: "Add product" }).click();
      await page.waitForURL(/\/admin\/products\/\d+\?saved=1/);
    }

    // Search and filters
    await page.goto(adminUrl(`/admin/products?q=${stamp}`));
    await expect(row(ITEMS[0])).toHaveCount(1);
    await expect(row(ITEMS[1])).toHaveCount(1);
    await page.getByLabel("Show", { exact: true }).selectOption("out");
    await page.getByRole("button", { name: "Show", exact: true }).click();
    await page.waitForURL(/status=out/);
    await expect(row(ITEMS[0])).toHaveCount(1);
    await expect(row(ITEMS[1])).toHaveCount(0);

    // Tick both and hide them, then give both the same stock
    await page.goto(adminUrl(`/admin/products?q=${stamp}`));
    const bulk = page.getByRole("form", { name: "Change many products at once" });
    for (const name of ITEMS) await row(name).getByRole("checkbox", { name: new RegExp(`^Tick ${name}`) }).check();
    await expect(bulk.getByText("2 products ticked")).toBeVisible();
    await bulk.getByLabel("With the ticked products").selectOption("hide");
    await bulk.getByRole("button", { name: "Apply to 2 products" }).click();
    await expect(bulk.getByText("2 products hidden from the store.")).toBeVisible();
    for (const name of ITEMS) await expect(row(name).getByRole("button", { name: /hidden, put on sale/ })).toBeVisible();

    await bulk.getByLabel("Select all on this page").check();
    await bulk.getByLabel("With the ticked products").selectOption("stock");
    await bulk.getByLabel("New stock").fill("0");
    await bulk.getByRole("button", { name: /^Apply to \d+ products$/ }).click();
    await expect(bulk.getByText(/^Stock set to 0 for \d+ products\.$/)).toBeVisible();
    for (const name of ITEMS) await expect(row(name).getByRole("spinbutton")).toHaveValue("0");

    // Inventory: both are out of stock; adding what arrived takes one off the list
    await page.goto(adminUrl("/admin/inventory?view=out"));
    await expect(row(ITEMS[0])).toHaveCount(1);
    await row(ITEMS[0]).getByLabel(`How many ${ITEMS[0]} arrived`).fill("12");
    await row(ITEMS[0]).getByRole("button", { name: /^Add/ }).click();
    await expect(row(ITEMS[0])).toHaveCount(0);
    await page.goto(adminUrl(`/admin/products?q=${encodeURIComponent(ITEMS[0])}`));
    await expect(row(ITEMS[0]).getByRole("spinbutton")).toHaveValue("12");

    // Delete both at once (to the Recycle Bin), then the category, and remove all three for good
    await page.goto(adminUrl(`/admin/products?q=${stamp}`));
    await bulk.getByLabel("Select all on this page").check();
    await bulk.getByLabel("With the ticked products").selectOption("delete");
    await bulk.getByRole("button", { name: /^Apply to \d+ products$/ }).click();
    await expect(bulk.getByText(/^2 products moved to the Recycle Bin\./)).toBeVisible();
    await page.goto(adminUrl("/admin/categories"));
    const categoryRow = visible(page.locator("li", { has: page.locator("summary", { hasText: CAT }) }));
    await categoryRow.locator("summary").click();
    await categoryRow.getByRole("button", { name: "Delete category" }).click();
    await categoryRow.getByRole("button", { name: "Move to Recycle Bin" }).click();
    await expect(categoryRow).toHaveCount(0);
    await page.goto(adminUrl("/admin/recycle-bin"));
    for (const label of [...ITEMS, CAT]) {
      const item = visible(page.locator("li", { hasText: label }));
      await item.getByRole("button", { name: /^Delete for good/ }).click();
      await item.getByLabel("Type your admin password to confirm").fill(ADMIN.password);
      await item.getByRole("button", { name: "Delete for good" }).click();
      await expect(page.locator("li", { hasText: label })).toHaveCount(0);
    }
  });

  test("staff can only ask to delete; the admin approves, restores, and deletes for good with the password", async ({ page, browser }) => {
    const name = `Approval Test Product ${stamp}`;

    // The admin adds a product to work with
    await signInAdmin(page, ADMIN);
    await page.goto(adminUrl("/admin/products/new"));
    await page.getByLabel("Product name").fill(name);
    await page.getByLabel("Category").selectOption({ label: "Napkins" });
    await page.getByLabel("MRP (₹)").fill("90");
    await page.getByLabel("Selling price (₹)").fill("90");
    await page.getByRole("spinbutton", { name: "Stock" }).fill("2");
    await page.getByRole("button", { name: "Add product" }).click();
    await page.waitForURL(/\/admin\/products\/\d+\?saved=1/);
    const productPath = page.url(); // the admin page, on the admin address

    // Staff ask for it to be deleted; they cannot delete it themselves
    const staff = await (await browser.newContext()).newPage();
    await signInAdmin(staff, STAFF);
    await expect(staff.getByRole("navigation", { name: "Admin" }).getByRole("link", { name: "Recycle bin" })).toHaveCount(0);
    await staff.goto(productPath);
    await staff.getByRole("button", { name: "Request deletion" }).click();
    await staff.getByRole("button", { name: "Send request" }).click();
    await expect(staff.getByText("Tell the admin why this should be deleted.")).toBeVisible();
    await staff.getByLabel("Reason").fill("Duplicate listing made by the test");
    await staff.getByRole("button", { name: "Send request" }).click();
    await expect(staff.getByText(/deletion request is waiting for an admin/)).toBeVisible();
    await staff.goto(adminUrl("/admin/recycle-bin"));
    await staff.waitForURL(/\/admin\/dashboard\?admin-only=1/);
    await staff.context().close();

    // The admin sees the request, with who asked and why, and approves it
    await page.goto(adminUrl("/admin/approvals"));
    const request = visible(page.locator("li", { hasText: name }));
    await expect(request).toContainText("Duplicate listing made by the test");
    await expect(request).toContainText("Store Staff");
    await request.getByRole("button", { name: /^Approve/ }).click();
    await expect(page.locator("li", { hasText: name })).toHaveCount(0);
    await expect(visible(page.locator("tr", { hasText: name }))).toContainText("approved");

    // It is in the Recycle Bin; restoring brings it back (hidden)
    await page.goto(adminUrl("/admin/recycle-bin"));
    const binned = () => visible(page.locator("li", { hasText: name }));
    await binned().getByRole("button", { name: /^Restore/ }).click();
    await expect(binned()).toHaveCount(0);
    await page.goto(productPath);
    await expect(page.getByRole("heading", { name: "Edit product" })).toBeVisible();
    await expect(visible(page.getByRole("checkbox", { name: /^On sale/ }))).not.toBeChecked();

    // Back to the bin, then delete for good: the wrong password is refused
    await page.getByRole("button", { name: "Delete product" }).click();
    await page.getByRole("button", { name: "Move to Recycle Bin" }).click();
    await expect(page.getByText(/This product is in the Recycle Bin/)).toBeVisible();
    await page.goto(adminUrl("/admin/recycle-bin"));
    await binned().getByRole("button", { name: /^Delete for good/ }).click();
    await binned().getByLabel("Type your admin password to confirm").fill("definitely-not-the-password");
    await binned().getByRole("button", { name: "Delete for good" }).click();
    await expect(binned().getByText("That password is not correct.")).toBeVisible();
    await binned().getByLabel("Type your admin password to confirm").fill(ADMIN.password);
    await binned().getByRole("button", { name: "Delete for good" }).click();
    await expect(binned()).toHaveCount(0);

    // Every step is in the activity log
    await page.goto(adminUrl("/admin/activity"));
    const log = visible(page.locator("tbody"));
    for (const step of ["Asked to delete", "Approved deletion of", "Restored", "Moved to Recycle Bin", "Deleted for good"]) {
      await expect(log).toContainText(step);
    }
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
    await signInAdmin(page, ADMIN);
    await page.goto(adminUrl(`/admin/orders/${orderId}`));
    await expect(page.getByRole("heading", { name: "Items to pack" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Delete order" })).toHaveCount(0);

    // The admin confirms it, and the customer finds a notification about it
    const orderNumber = ((await page.getByRole("heading", { level: 1 }).innerText()).match(/HS\d+/) ?? [""])[0];
    await page.getByLabel("Move the order to").selectOption("confirmed");
    await page.getByRole("button", { name: "Update order" }).click();
    await expect(page.locator("section", { has: page.getByRole("heading", { name: "History" }) })).toContainText("Confirmed");
    await shopper.goto("/account/notifications");
    const note = () => shopper.getByRole("listitem").filter({ hasText: `Order ${orderNumber} is confirmed` });
    await expect(note()).toContainText("Unread");
    await expect(note().getByRole("link", { name: "View order" })).toHaveAttribute("href", `/account/orders/${orderId}`);
    await note().getByRole("button", { name: /^Mark as read/ }).click();
    await expect(note()).not.toContainText("Unread");
    await shopper.goto(`/account/orders/${orderId}`);

    await shopper.getByRole("button", { name: "Cancel order" }).click();
    await shopper.getByRole("button", { name: "Yes, cancel order" }).click();
    await expect(shopper.getByText("Cancelled", { exact: true }).first()).toBeVisible();

    // Once it is cancelled, "delete" moves it to Deleted orders (the bin). Nothing is destroyed yet.
    await page.goto(adminUrl(`/admin/orders/${orderId}`));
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
    await page.goto(adminUrl(`/admin/orders/${orderId}`));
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
    await page.goto(adminUrl(`/admin/orders/${orderId}`));
    await expect(page.getByRole("heading", { name: "This page is not on our shelves" })).toBeVisible();
  });

  test("orders can be filtered, and store settings are for admins", async ({ page }) => {
    await signInAdmin(page, ADMIN);
    await page.goto(adminUrl("/admin/orders?status=cancelled"));
    await expect(page.getByRole("heading", { name: "Orders" })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Filter orders" }).getByRole("link", { name: "Cancelled" })).toHaveAttribute("aria-current", "page");

    await page.goto(adminUrl("/admin/settings"));
    await expect(page.getByLabel("Store name")).toHaveValue(/.+/);
    await page.getByLabel("Delivery charge (₹)").fill("-5");
    await page.getByRole("button", { name: "Save settings" }).click();
    await expect(page.getByText("Delivery charge cannot be less than 0.")).toBeVisible();
  });
});
