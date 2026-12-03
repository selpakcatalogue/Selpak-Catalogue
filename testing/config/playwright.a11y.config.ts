import { defineConfig, devices } from "@playwright/test";

/**
 * Accessibility checks with axe-core, in the installed Microsoft Edge.
 * They only open public pages; nothing is written to the database.
 *
 * Start the site first:  npx next build && npx next start -p 3200
 * Run:                   npm run test:a11y
 * Another address:       TEST_BASE_URL=http://localhost:3000 npm run test:a11y
 */
export default defineConfig({
  testDir: "../accessibility",
  testMatch: "**/*.a11y.ts",
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  outputDir: "../reports/a11y-results",
  reporter: [["list"]],
  use: {
    baseURL: process.env.TEST_BASE_URL ?? "http://localhost:3200",
    channel: process.env.PW_CHANNEL ?? "msedge",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: process.env.PW_CHANNEL ?? "msedge" } },
    { name: "phone", use: { ...devices["Pixel 7"], channel: process.env.PW_CHANNEL ?? "msedge" } },
  ],
});
