import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Locator, type Page } from "@playwright/test";

/** Test logins live in .test-accounts.local (git-ignored): customer, password, admin, admin_password. */
function readAccounts(): Record<string, string> {
  const file = join(process.cwd(), ".test-accounts.local");
  const text = readFileSync(file, "utf8").replace(/^﻿/, "");
  return Object.fromEntries(
    text
      .split(/\r?\n/)
      .filter((line) => line.includes("="))
      .map((line) => [line.slice(0, line.indexOf("=")).trim(), line.slice(line.indexOf("=") + 1).trim()]),
  );
}

const accounts = readAccounts();
export const CUSTOMER = { email: accounts.customer, password: accounts.password };
export const ADMIN = { email: accounts.admin, password: accounts.admin_password };
export const STAFF = { email: accounts.staff, password: accounts.staff_password };

/** The admin panel's address (its own host when the store and the admin panel are kept apart). */
export const ADMIN_ORIGIN = (process.env.E2E_ADMIN_URL ?? "").replace(/\/$/, "");
/** True when the admin panel has its own address, so the store must not know /admin at all. */
export const SEPARATE_ADMIN = Boolean(ADMIN_ORIGIN) && ADMIN_ORIGIN !== (process.env.E2E_BASE_URL ?? "").replace(/\/$/, "");
/** Full address of an admin page, e.g. adminUrl("/admin/products"). */
export const adminUrl = (path: string) => `${ADMIN_ORIGIN}${path}`;

/** Signs in on the admin panel's own sign-in page and waits for the dashboard. */
export async function signInAdmin(page: Page, who: { email: string; password: string }) {
  await page.goto(adminUrl("/admin/login"));
  await page.getByLabel("Email").fill(who.email);
  await page.getByLabel("Password", { exact: true }).fill(who.password);
  await page.getByRole("button", { name: "Sign in to admin" }).click();
  await page.waitForURL("**/admin/dashboard");
}

/** Next.js keeps the previous page in the DOM (hidden) for instant back navigation; tests only want what is visible. */
export const visible = (locator: Locator) => locator.filter({ visible: true });

export async function signIn(page: Page, who: { email: string; password: string }, next = "/account") {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email").fill(who.email);
  await page.getByLabel("Password", { exact: true }).fill(who.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(`**${next}`);
}

/** Fails the test if the page logs an error or throws. Call at the start of a test. */
export function watchConsole(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text().split("\n")[0]);
  });
  page.on("pageerror", (error) => errors.push(String(error)));
  return errors;
}

/** Removes everything from the signed-in customer's cart, so a test never starts with leftovers from an earlier run. */
export async function emptyCart(page: Page) {
  await page.goto("/cart");
  await expect(visible(page.getByRole("heading", { level: 1, name: "Your cart" }))).toBeVisible();
  const empty = visible(page.getByText("Your cart is empty"));
  const remove = visible(page.getByRole("button", { name: /^Remove / }));
  await expect(empty.or(remove.first())).toBeVisible();
  while ((await remove.count()) > 0) {
    const before = await remove.count();
    await remove.first().click();
    await expect.poll(() => remove.count()).toBeLessThan(before);
  }
  await expect(empty).toBeVisible();
}

/** On the checkout page: makes sure the customer has a delivery address, adding one through the form if needed. */
export async function ensureAddress(page: Page) {
  await expect(page.getByRole("heading", { name: "1. Delivery address" })).toBeVisible();
  if ((await page.getByRole("radio", { name: /Mobile:/ }).count()) > 0) return;
  await visible(page.getByLabel("Full name")).fill("Test Customer");
  await visible(page.getByLabel("Mobile number")).fill("9876543210");
  await visible(page.getByLabel("House number and street")).fill("12 Shanti Nagar, MG Road");
  await visible(page.getByLabel("City")).fill("Pune");
  await visible(page.getByLabel("PIN code")).fill("411001");
  await visible(page.getByLabel("State")).selectOption("Maharashtra");
  await visible(page.getByRole("button", { name: "Save address" })).click();
  await expect(page.getByRole("radio", { name: /Test Customer/ }).first()).toBeVisible();
}

export async function cartCount(page: Page): Promise<number> {
  const label = await page.getByRole("link", { name: /^Cart,/ }).getAttribute("aria-label");
  return Number(label?.match(/(\d+)/)?.[1] ?? 0);
}

export async function expectCartCount(page: Page, count: number) {
  await expect.poll(() => cartCount(page)).toBe(count);
}
