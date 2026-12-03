// Puppeteer smoke check: opens the store in the installed Microsoft Edge, looks for page errors,
// measures load time and saves screenshots. Read-only.
//
// Start the site first:  npx next build && npx next start -p 3200
// Run:                   npm run test:puppeteer
import { mkdirSync } from "node:fs";
import puppeteer from "puppeteer";

const BASE = process.env.TEST_BASE_URL ?? "http://localhost:3200";
// No Chrome is downloaded for Puppeteer on this computer; it drives Edge.
const EDGE = process.env.PUPPETEER_EXECUTABLE_PATH ?? "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const OUT = "testing/reports/puppeteer";
const PAGES = [
  { path: "/", name: "home" },
  { path: "/shop", name: "shop" },
  { path: "/categories", name: "categories" },
  { path: "/login", name: "login" },
];

mkdirSync(OUT, { recursive: true });
const browser = await puppeteer.launch({ executablePath: EDGE, headless: true });
const failures = [];

try {
  for (const viewport of [{ label: "desktop", width: 1280, height: 900 }, { label: "phone", width: 390, height: 800, isMobile: true }]) {
    const page = await browser.newPage();
    await page.setViewport(viewport);
    const errors = [];
    page.on("pageerror", (error) => errors.push(`page error: ${error.message}`));
    page.on("console", (message) => message.type() === "error" && errors.push(`console error: ${message.text().slice(0, 200)}`));
    page.on("response", (response) => response.status() >= 500 && errors.push(`HTTP ${response.status()} ${response.url()}`));

    for (const { path, name } of PAGES) {
      errors.length = 0;
      const started = Date.now();
      // "load" (not "networkidle"): the site keeps a connection open for streamed content, so the network never goes idle.
      const response = await page.goto(BASE + path, { waitUntil: "load", timeout: 90_000 });
      const ms = Date.now() - started;
      await new Promise((resolve) => setTimeout(resolve, 1200)); // let late content and scripts settle
      const title = await page.title();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      await page.screenshot({ path: `${OUT}/${name}-${viewport.label}.png`, fullPage: false });

      const problems = [...errors];
      if (![200, 304].includes(response?.status() ?? 0)) problems.push(`status ${response?.status()}`); // 304 = unchanged, served from cache
      if (!title) problems.push("empty <title>");
      if (overflow > 0) problems.push(`page is ${overflow}px wider than the screen`);

      console.log(`${problems.length ? "FAIL" : "ok  "}  ${viewport.label.padEnd(7)} ${path.padEnd(12)} ${String(ms).padStart(5)} ms  "${title}"`);
      for (const problem of problems) {
        console.log(`        ${problem}`);
        failures.push(`${viewport.label} ${path}: ${problem}`);
      }
    }
    await page.close();
  }
} finally {
  await browser.close();
}

console.log(failures.length ? `\n${failures.length} problem(s). Screenshots: ${OUT}/` : `\nAll pages fine. Screenshots: ${OUT}/`);
process.exit(failures.length ? 1 : 0);
