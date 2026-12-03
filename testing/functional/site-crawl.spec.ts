import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";

/**
 * Opens every public page it can reach by following links from the home page, and records what
 * is wrong with each one. READ-ONLY: it only loads pages. Nothing is clicked that could save data.
 *
 * For every page it records: HTTP status, console errors, script errors, failed requests,
 * broken images, sideways scrolling, missing <title> / <h1>, and links that lead nowhere.
 * The findings are written to testing/reports/functional/crawl-<project>.json; the test itself
 * fails only for hard breakage (a page that does not load, a script error, a 5xx).
 */
const MAX_PAGES = Number(process.env.CRAWL_MAX_PAGES ?? 120);
const START = ["/", "/shop", "/categories", "/cart", "/wishlist", "/login", "/register", "/forgot-password", "/contact"];
// Pages that need a login send visitors to the sign-in page; that redirect is the expected result.
const SKIP = [/^\/auth\//, /^\/api\//, /^\/admin/, /\.(png|jpe?g|webp|svg|ico|pdf|xml|txt)$/i];

interface PageReport {
  path: string;
  finalPath: string;
  status: number | null;
  title: string;
  h1: string[];
  loadMs: number;
  consoleErrors: string[];
  pageErrors: string[];
  failedRequests: string[];
  badResponses: string[];
  brokenImages: string[];
  imagesWithoutAlt: number;
  overflowPx: number;
  emptyLinks: number;
  unlabeledControls: string[];
  links: string[];
}

async function inspect(page: Page, path: string): Promise<PageReport> {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedRequests: string[] = [];
  const badResponses: string[] = [];
  const onConsole = (m: import("@playwright/test").ConsoleMessage) => {
    if (m.type() === "error") consoleErrors.push(m.text().split("\n")[0].slice(0, 300));
  };
  const onPageError = (e: Error) => pageErrors.push(String(e).slice(0, 300));
  const onFailed = (r: import("@playwright/test").Request) => {
    const reason = r.failure()?.errorText ?? "";
    // Aborted requests are prefetches cancelled by navigation, not failures.
    if (!/aborted|cancell?ed|NS_BINDING_ABORTED/i.test(reason)) failedRequests.push(`${r.url().slice(0, 160)} (${reason})`);
  };
  const onResponse = (r: import("@playwright/test").Response) => {
    if (r.status() >= 400) badResponses.push(`${r.status()} ${r.url().slice(0, 160)}`);
  };
  page.on("console", onConsole);
  page.on("pageerror", onPageError);
  page.on("requestfailed", onFailed);
  page.on("response", onResponse);

  const started = Date.now();
  let status: number | null = null;
  try {
    const response = await page.goto(path, { waitUntil: "load", timeout: 60_000 });
    status = response?.status() ?? null;
  } catch (error) {
    pageErrors.push(`navigation failed: ${String(error).split("\n")[0]}`);
  }
  const loadMs = Date.now() - started;
  await page.waitForTimeout(900); // late content, hydration, lazy images near the top

  // Scroll through the page so lazy images load before they are judged.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 700) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 40));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(400);

  const dom = await page.evaluate(() => {
    const shown = (el: Element) => (el as HTMLElement).checkVisibility?.() ?? true;
    // Decorative duplicates (aria-hidden, not reachable by keyboard) are deliberately nameless.
    const reachable = (el: Element) => !el.closest('[aria-hidden="true"]') && el.getAttribute("tabindex") !== "-1";
    const images = [...document.images].filter(shown);
    const controls = [...document.querySelectorAll("button, a[href], input:not([type=hidden]), select, textarea")].filter((el) => shown(el) && reachable(el));
    const nameOf = (el: Element) =>
      (
        el.getAttribute("aria-label") ||
        (el.getAttribute("aria-labelledby") && document.getElementById(el.getAttribute("aria-labelledby") as string)?.textContent) ||
        (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent) ||
        el.closest("label")?.textContent ||
        el.textContent ||
        el.getAttribute("title") ||
        el.getAttribute("placeholder") ||
        (el.querySelector("img[alt]") as HTMLImageElement | null)?.alt ||
        (el as HTMLInputElement).value ||
        ""
      ).trim();
    return {
      title: document.title,
      h1: [...document.querySelectorAll("h1")].filter(shown).map((h) => (h.textContent ?? "").trim().slice(0, 80)),
      brokenImages: images.filter((img) => img.complete && img.naturalWidth === 0).map((img) => img.currentSrc || img.src),
      imagesWithoutAlt: images.filter((img) => !img.hasAttribute("alt")).length,
      overflowPx: document.documentElement.scrollWidth - window.innerWidth,
      emptyLinks: [...document.querySelectorAll("a")].filter((a) => shown(a) && (!a.getAttribute("href") || a.getAttribute("href") === "#")).length,
      unlabeledControls: controls.filter((el) => !nameOf(el)).map((el) => el.outerHTML.slice(0, 120)),
      links: [...new Set([...document.querySelectorAll("a[href]")].map((a) => (a as HTMLAnchorElement).href))],
    };
  });

  page.off("console", onConsole);
  page.off("pageerror", onPageError);
  page.off("requestfailed", onFailed);
  page.off("response", onResponse);

  return {
    path,
    finalPath: new URL(page.url()).pathname + new URL(page.url()).search,
    status,
    loadMs,
    consoleErrors,
    pageErrors,
    failedRequests,
    badResponses,
    ...dom,
  };
}

test("crawl every public page and record problems", async ({ page, baseURL, request }, testInfo) => {
  const origin = new URL(baseURL as string).origin;
  const queue = [...START];
  const seen = new Set(queue);
  const reports: PageReport[] = [];
  const outbound = new Set<string>();

  while (queue.length && reports.length < MAX_PAGES) {
    const path = queue.shift() as string;
    const report = await inspect(page, path);
    reports.push(report);
    for (const href of report.links) {
      const url = new URL(href);
      if (url.origin !== origin) {
        if (/^https?:$/.test(url.protocol)) outbound.add(url.href);
        continue;
      }
      const next = url.pathname + url.search;
      if (seen.has(next) || SKIP.some((rule) => rule.test(url.pathname))) continue;
      seen.add(next);
      queue.push(next);
    }
  }

  // Every internal link found on any page must answer (dead-link check), including ones not opened above.
  const deadLinks: string[] = [];
  for (const path of seen) {
    if (reports.some((r) => r.path === path)) continue;
    const response = await request.get(path, { maxRedirects: 5, failOnStatusCode: false });
    if (response.status() >= 400) deadLinks.push(`${response.status()} ${path}`);
  }

  const dir = join(process.cwd(), "testing", "reports", "functional");
  mkdirSync(dir, { recursive: true });
  const summary = {
    project: testInfo.project.name,
    viewport: page.viewportSize(),
    baseURL,
    crawledAt: new Date().toISOString(),
    pagesOpened: reports.length,
    internalLinksKnown: seen.size,
    notOpened: queue,
    deadLinks,
    outboundLinks: [...outbound],
    pages: reports.map(({ links, ...rest }) => ({ ...rest, linkCount: links.length })),
  };
  writeFileSync(join(dir, `crawl-${testInfo.project.name}.json`), JSON.stringify(summary, null, 1));

  const hard = reports.flatMap((r) => [
    ...(r.status === null || r.status >= 500 ? [`${r.path}: status ${r.status}`] : []),
    ...r.pageErrors.map((e) => `${r.path}: ${e}`),
  ]);
  expect(reports.length, "at least the start pages were opened").toBeGreaterThanOrEqual(START.length);
  expect(hard, hard.join("\n")).toEqual([]);
});
