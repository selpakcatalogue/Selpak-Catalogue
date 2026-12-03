import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/** Everything axe found, per page, for the dashboard (testing/reports/accessibility/axe-<project>.json). */
const found: { path: string; violations: { id: string; impact: string | null | undefined; help: string; nodes: number; example: string }[] }[] = [];
test.afterAll(({}, testInfo) => {
  const dir = join(process.cwd(), "testing", "reports", "accessibility");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `axe-${testInfo.project.name}.json`), JSON.stringify(found, null, 1));
});

/** Public pages every shopper sees. The product page is found from the shop page, so no slug is hard-coded. */
const PAGES = ["/", "/shop", "/categories", "/cart", "/login", "/register", "/contact"];

type Violation = Awaited<ReturnType<AxeBuilder["analyze"]>>["violations"][number];

const describe = (violations: Violation[]) =>
  violations
    .map((v) => `[${v.impact}] ${v.id}: ${v.help} (${v.nodes.length} place${v.nodes.length === 1 ? "" : "s"})\n    e.g. ${v.nodes[0]?.target.join(" ")}`)
    .join("\n");

async function check(page: import("@playwright/test").Page, path: string) {
  await page.goto(path, { waitUntil: "load" });
  await page.waitForTimeout(1200);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();

  found.push({ path, violations: violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length, example: v.nodes[0]?.target.join(" ") ?? "" })) });
  // Everything found is printed, so the report is useful even when the test passes.
  if (violations.length) console.log(`\n${path}\n${describe(violations)}`);

  // Only problems that stop people using the page fail the test. "serious" and below are listed above to fix over time.
  const blocking = violations.filter((v) => v.impact === "critical");
  expect(blocking, describe(blocking)).toEqual([]);
}

for (const path of PAGES) {
  test(`no critical accessibility problems on ${path}`, async ({ page }) => {
    await check(page, path);
  });
}

test("no critical accessibility problems on a product page", async ({ page }) => {
  await page.goto("/shop", { waitUntil: "load" });
  const href = await page.locator('a[href^="/product/"]').first().getAttribute("href");
  expect(href, "the shop page links to at least one product").toBeTruthy();
  await check(page, href as string);
});
