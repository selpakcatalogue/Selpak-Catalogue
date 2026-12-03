import { expect, test } from "@playwright/test";
import { ADMIN, adminUrl, CUSTOMER, emptyCart, ensureAddress, expectCartCount, signIn, signInAdmin, visible, watchConsole } from "./helpers";

test.describe.serial("shopping", () => {
  test.beforeAll(async ({ browser }) => {
    // Start from an empty account cart, whatever an earlier run left behind.
    const context = await browser.newContext({ baseURL: test.info().project.use.baseURL });
    const page = await context.newPage();
    await signIn(page, CUSTOMER);
    await emptyCart(page);
    await context.close();
  });

  test("a guest's cart survives signing in, and a cash-on-delivery order can be placed and cancelled", async ({ page }) => {
    const errors = watchConsole(page);

    // Guest fills the cart
    await page.goto("/category/facial-tissue");
    await page.getByRole("button", { name: "Add Facial Tissue Mini, 70 sheets to cart" }).click();
    await expectCartCount(page, 1);
    await visible(page.getByRole("button", { name: "Increase quantity" })).first().click();
    await expectCartCount(page, 2);

    // Cart shows the right sum: 2 x 175 = 350, below the free-delivery limit
    await page.goto("/cart");
    const summary = page.getByRole("complementary", { name: "Order summary" });
    await expect(summary).toContainText("₹350");
    await expect(summary).toContainText(/Add ₹\d+ more for free delivery/);

    // Signing in keeps the cart and continues to checkout
    await summary.getByRole("link", { name: "Sign in to check out" }).click();
    await page.getByLabel("Email").fill(CUSTOMER.email);
    await page.getByLabel("Password", { exact: true }).fill(CUSTOMER.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL("**/checkout");
    await ensureAddress(page);
    await expect(page.getByRole("complementary", { name: "Your order" })).toContainText("Facial Tissue Mini");

    // Place the order with cash on delivery
    await page.getByRole("radio", { name: /Cash on delivery/ }).check();
    await page.getByRole("button", { name: /Place order for/ }).click();
    await page.waitForURL(/\/account\/orders\/\d+\?placed=1/);
    await expect(page.getByText("Thank you. Your order is placed.")).toBeVisible();
    await expect(visible(page.locator("main"))).toContainText("Facial Tissue Mini");
    await expectCartCount(page, 0);

    // The customer can cancel it before it is packed
    await page.getByRole("button", { name: "Cancel order" }).click();
    await page.getByRole("button", { name: "Yes, cancel order" }).click();
    await expect(page.getByText("Cancelled", { exact: true }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Cancel order" })).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test("online payment in test mode: a failed try can be retried and then succeeds", async ({ page }) => {
    await signIn(page, CUSTOMER);
    await page.goto("/product/nap-cocktail-50");
    await page.getByRole("button", { name: /^Add .* to cart$/ }).first().click();
    await expect(page.getByText(/^Added to cart/)).toBeVisible(); // shown once the cart is saved to the account
    await expectCartCount(page, 1);

    // Go through the cart, the way a shopper does
    await page.goto("/cart");
    await page.getByRole("link", { name: "Go to checkout" }).click();
    await page.waitForURL("**/checkout");
    await ensureAddress(page);
    // The store owner can switch online payment off (for example until a gateway is connected).
    test.skip((await page.getByRole("radio", { name: /Pay online/ }).count()) === 0, "Online payment is switched off in the store settings");
    await page.getByRole("radio", { name: /Pay online/ }).check();
    await page.getByRole("button", { name: /Place order for/ }).click();
    await page.waitForURL(/\/checkout\/pay\/\d+/);
    await expect(page.getByText("Test mode.")).toBeVisible();

    await page.getByRole("button", { name: "Simulate a failed payment" }).click();
    await expect(page.getByText("The payment did not go through.")).toBeVisible();

    await page.getByRole("button", { name: /^Pay .*\(test\)$/ }).click();
    await page.waitForURL(/\/account\/orders\/\d+\?placed=1/);
    await expect(visible(page.locator("main"))).toContainText("Online payment: paid");

    // Tidy up: cancel so stock goes back
    await page.getByRole("button", { name: "Cancel order" }).click();
    await page.getByRole("button", { name: "Yes, cancel order" }).click();
    await expect(page.getByText("Cancelled", { exact: true }).first()).toBeVisible();
  });

  test("Buy now orders just that product and leaves the cart alone", async ({ page }) => {
    await signIn(page, CUSTOMER);
    await emptyCart(page);

    // Something already in the cart must stay there
    await page.goto("/product/hanky-lotion");
    await page.getByRole("button", { name: /^Add .* to cart$/ }).first().click();
    await expect(page.getByText(/^Added to cart/)).toBeVisible();
    await expectCartCount(page, 1);

    // Buy now on another product, quantity 2
    await page.goto("/product/nap-lunch-75");
    await visible(page.getByLabel("Quantity")).selectOption("2");
    await visible(page.getByRole("button", { name: "Buy now" })).first().click();
    await page.waitForURL(/\/checkout\?buy=\d+&qty=2/);
    const summary = page.getByRole("complementary", { name: "Buying now" });
    await expect(summary).toContainText("Luncheon Napkin");
    await expect(summary).toContainText("Qty 2");
    await expect(summary).not.toContainText("Hanky");

    await ensureAddress(page);
    await page.getByRole("radio", { name: /Cash on delivery/ }).check();
    await page.getByRole("button", { name: /Place order for/ }).first().click();
    await page.waitForURL(/\/account\/orders\/\d+\?placed=1/);
    await expect(page.getByText("Thank you. Your order is placed.")).toBeVisible();
    await expect(visible(page.locator("main"))).toContainText("2 x");

    // The cart still holds the hanky
    await expectCartCount(page, 1);

    // Tidy up
    await page.getByRole("button", { name: "Cancel order" }).click();
    await page.getByRole("button", { name: "Yes, cancel order" }).click();
    await expect(page.getByText("Cancelled", { exact: true }).first()).toBeVisible();
    await emptyCart(page);
  });

  test("a coupon made by the admin gives its discount at checkout and shows on the bill", async ({ page, browser }) => {
    // The admin makes sure the test coupon exists and is switched on: 10% off, up to ₹30, orders of ₹100 or more.
    const admin = await (await browser.newContext({ baseURL: test.info().project.use.baseURL })).newPage();
    await signInAdmin(admin, ADMIN);
    await admin.goto(adminUrl("/admin/coupons"));
    const row = visible(admin.locator("li", { has: admin.locator("summary", { hasText: "E2ETEST" }) }));
    if ((await row.count()) === 0) {
      const form = admin.locator('section[aria-labelledby="new-coupon"]');
      await form.getByLabel("Coupon code").fill("e2etest");
      await form.getByLabel("Discount (%)").fill("10");
      await form.getByLabel("Minimum order (₹)").fill("100");
      await form.getByLabel("Largest discount (₹)").fill("30");
      await form.getByRole("button", { name: "Add coupon" }).click();
      await expect(row).toBeVisible();
    } else {
      await row.locator("summary").click();
      const on = row.getByRole("checkbox", { name: /^Coupon is on/ });
      if (!(await on.isChecked())) {
        await on.check();
        await row.getByRole("button", { name: "Save coupon" }).click();
        await expect(row.getByText("Coupon saved.")).toBeVisible();
      }
    }
    await admin.context().close();

    // The customer buys one Hanky Classic (₹280): 10% is ₹28
    await signIn(page, CUSTOMER);
    await page.goto("/product/hanky-classic");
    await visible(page.getByRole("button", { name: "Buy now" })).first().click();
    await page.waitForURL(/\/checkout\?buy=\d+&qty=1/);
    await ensureAddress(page);
    const summary = page.getByRole("complementary", { name: "Buying now" });

    await summary.getByLabel("Coupon code").fill("nope123");
    await summary.getByRole("button", { name: "Apply" }).click();
    await expect(page.getByRole("complementary", { name: "Buying now" }).getByRole("alert")).toHaveText("This coupon code is not valid.");

    await page.getByRole("complementary", { name: "Buying now" }).getByLabel("Coupon code").fill("e2etest");
    await page.getByRole("complementary", { name: "Buying now" }).getByRole("button", { name: "Apply" }).click();
    await expect(summary.getByText("E2ETEST applied: you save ₹28")).toBeVisible();
    await expect(summary).toContainText("Coupon (E2ETEST)");

    await page.getByRole("radio", { name: /Cash on delivery/ }).check();
    await page.getByRole("button", { name: /Place order for/ }).first().click();
    await page.waitForURL(/\/account\/orders\/\d+\?placed=1/);
    const orderUrl = page.url();
    await expect(visible(page.locator("main"))).toContainText("Coupon (E2ETEST)");
    await expect(visible(page.locator("main"))).toContainText("-₹28");

    // The same customer cannot use it twice while that order stands
    await page.goto("/checkout?buy=31&qty=1&coupon=E2ETEST");
    await expect(page.getByRole("complementary", { name: "Buying now" }).getByRole("alert")).toHaveText("You have already used this coupon.");

    // Tidy up: cancelling the order frees the coupon again
    await page.goto(orderUrl);
    await page.getByRole("button", { name: "Cancel order" }).click();
    await page.getByRole("button", { name: "Yes, cancel order" }).click();
    await expect(page.getByText("Cancelled", { exact: true }).first()).toBeVisible();
  });

  test("checkout and account are closed to signed-out visitors", async ({ page }) => {
    await page.goto("/checkout");
    await page.waitForURL(/\/login\?next=%2Fcheckout/);
    await expect(page).toHaveURL(/\/login\?next=%2Fcheckout/);
    await page.goto("/account/orders");
    await page.waitForURL(/\/login\?next=/);
    await expect(page).toHaveURL(/\/login\?next=/);
  });

  test("wishlist asks signed-out visitors to sign in and saves for signed-in customers", async ({ page }) => {
    await page.goto("/product/hanky-menthol");
    await page.getByRole("button", { name: "Save for later" }).click();
    await expect(page.getByText("Sign in to save products to your wishlist.")).toBeVisible();

    await signIn(page, CUSTOMER);
    await page.goto("/product/hanky-menthol");
    const save = page.getByRole("button", { name: /Save for later|Saved/ });
    if ((await save.innerText()).includes("Saved")) await save.click(); // start from a clean state
    await expect(page.getByRole("button", { name: "Save for later" })).toBeVisible();
    await page.getByRole("button", { name: "Save for later" }).click();
    await expect(page.getByRole("button", { name: "Saved" })).toBeVisible();

    await page.goto("/wishlist");
    await expect(visible(page.getByRole("link", { name: "Hanky Menthol Scented" })).first()).toBeVisible();

    await page.goto("/product/hanky-menthol");
    await page.getByRole("button", { name: "Saved" }).click();
    await expect(page.getByRole("button", { name: "Save for later" })).toBeVisible();
  });

  test("the address form explains what is wrong", async ({ page }) => {
    await signIn(page, CUSTOMER);
    await page.goto("/account/addresses");
    const form = page.locator("form", { has: page.locator("#address-new-full_name") });
    await form.getByLabel("PIN code").fill("12");
    await form.getByRole("button", { name: "Save address" }).click();
    await expect(form.getByText("Enter a 6-digit PIN code.")).toBeVisible();
    await expect(form.getByText("Enter a 10-digit mobile number.")).toBeVisible();
  });

  test("passwords can be shown, a forgotten one gets a code, and changing one needs the current password", async ({ page }) => {
    await page.goto("/login");
    const password = visible(page.getByLabel("Password", { exact: true }));
    await password.fill("secret-123");
    await expect(password).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: "Show password" }).click();
    await expect(password).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: "Hide password" }).click();
    await expect(password).toHaveAttribute("type", "password");

    // Forgot password: the answer never tells whether an account exists (no email is sent for this one)
    await page.getByRole("link", { name: "Forgot your password?" }).click();
    await page.waitForURL("**/forgot-password");
    await visible(page.getByLabel("Email")).fill(`nobody.${Date.now()}@householdstore.in`);
    await page.getByRole("button", { name: "Send me a code" }).click();
    await expect(page.getByRole("status").filter({ hasText: "we have sent it a code" })).toBeVisible();
    // A wrong code is refused, and the new password is checked before anything is sent
    await page.getByLabel("Code from the email").fill("123456");
    await page.getByLabel("New password", { exact: true }).fill("short");
    await page.getByRole("button", { name: "Save new password" }).click();
    await expect(page.getByText("Use at least 8 characters.")).toBeVisible();
    await page.getByLabel("New password", { exact: true }).fill("a-long-new-password");
    await page.getByLabel("New password again").fill("a-long-new-password");
    await page.getByRole("button", { name: "Save new password" }).click();
    await expect(page.getByText(/That code is not right/)).toBeVisible();
    await expect(page.getByRole("button", { name: /Send a new code/ })).toBeVisible();

    // Changing the password asks for the current one first
    await signIn(page, CUSTOMER, "/account/profile");
    const form = page.locator("#password");
    const fill = async (current: string, next: string, again: string) => {
      await form.getByLabel("Current password").fill(current);
      await form.getByLabel("New password").fill(next);
      await form.getByLabel("Type it again").fill(again);
      await form.getByRole("button", { name: "Change password" }).click();
    };
    await fill(CUSTOMER.password, "another-pass-123", "different-pass-456");
    await expect(form.getByText("The two passwords do not match.")).toBeVisible();
    await fill("definitely-not-it-1", "another-pass-123", "another-pass-123");
    await expect(form.getByText("That is not your current password.")).toBeVisible();
  });

  test("five wrong passwords make the sign-in wait, and only for that email", async ({ page }) => {
    // An address nobody owns, new for every run, so the wait never lands on a real account.
    const stranger = `wrong.tries.${Date.now()}@householdstore.in`;
    await page.goto("/login");
    const tryPassword = async (email: string, password: string) => {
      await visible(page.getByLabel("Email")).fill(email);
      await visible(page.getByLabel("Password", { exact: true })).fill(password);
      await visible(page.getByRole("button", { name: "Sign in", exact: true })).click();
    };
    for (const left of ["4 tries left.", "3 tries left.", "2 tries left.", "1 try left, then you will have to wait."]) {
      await tryPassword(stranger, "not-the-password");
      await expect(page.getByText(`Email or password is not correct. ${left}`)).toBeVisible();
    }
    await tryPassword(stranger, "not-the-password");
    await expect(page.getByText("Too many wrong tries.")).toBeVisible();
    await expect(page.getByText(/Try again in 1[45] min/).first()).toBeVisible();

    // Still waiting on the next try: the sign-in server is not even asked
    await tryPassword(stranger, "not-the-password");
    await expect(page.getByText("Too many wrong tries.")).toBeVisible();

    // The wait belongs to that email: another one starts with all five tries
    await tryPassword(`other.${stranger}`, "not-the-password");
    await expect(page.getByText("Email or password is not correct. 4 tries left.")).toBeVisible();
    await expect(page.getByText("Too many wrong tries.")).toHaveCount(0);
  });
});
