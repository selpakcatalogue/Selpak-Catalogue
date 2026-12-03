import { defineConfig, devices } from "@playwright/test";

/**
 * READ-ONLY browser checks across engines and screen sizes (testing/functional/*.spec.ts).
 * These tests open pages and use harmless controls (search, sort, filters, menus). They never
 * register, pay, place orders or save anything, so they are safe against the real database.
 *
 * The full shopping and admin suite (which signs in and writes test orders) is the main
 * Playwright config in the project root: `npm run test:e2e`.
 *
 * Start the site first:  npx next build && npx next start -p 3200
 * Run everything:        npm run test:browsers
 * One browser:           npm run test:browsers -- --project=firefox-desktop
 * Another address:       TEST_BASE_URL=https://your-preview.vercel.app npm run test:browsers
 *
 * Engines: "edge-*" uses the installed Microsoft Edge (Chromium). Firefox and WebKit (Safari's
 * engine) are Playwright's own builds, installed with `npx playwright install firefox webkit`.
 * Phone and tablet projects are EMULATION (screen size, touch, user agent), not real devices.
 */
const edge = { channel: process.env.PW_CHANNEL ?? "msedge" };

export default defineConfig({
  testDir: "../functional",
  testMatch: "**/*.spec.ts",
  outputDir: "../reports/functional/playwright-artifacts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 15 * 60_000,
  expect: { timeout: 15_000 },
  reporter: [["list"], ["json", { outputFile: "../reports/functional/playwright-results.json" }]],
  use: {
    baseURL: process.env.TEST_BASE_URL ?? "http://localhost:3200",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "edge-desktop", use: { ...devices["Desktop Chrome"], ...edge, viewport: { width: 1920, height: 1080 } } },
    { name: "edge-laptop", use: { ...devices["Desktop Chrome"], ...edge, viewport: { width: 1366, height: 768 } } },
    { name: "edge-tablet", use: { ...devices["Galaxy Tab S4"], ...edge } },
    { name: "edge-phone", use: { ...devices["Pixel 7"], ...edge } },
    { name: "firefox-desktop", use: { ...devices["Desktop Firefox"], viewport: { width: 1366, height: 768 } } },
    { name: "webkit-desktop", use: { ...devices["Desktop Safari"], viewport: { width: 1366, height: 768 } } },
    { name: "webkit-iphone", use: { ...devices["iPhone 14"] } },
    { name: "webkit-ipad", use: { ...devices["iPad (gen 7)"] } },
  ],
});
