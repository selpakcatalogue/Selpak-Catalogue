import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run in a real browser against the running site and the real Supabase project.
 * They use the installed Microsoft Edge by default (set PW_CHANNEL=chrome to use Chrome).
 * Test logins are read from .test-accounts.local, which is never committed.
 *
 * The tests run against a production build (next build + next start), because that is what
 * shoppers get. The dev server keeps its own page cache and can show a hidden product for a while.
 */
const port = Number(process.env.E2E_PORT ?? 3200);
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${port}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 20_000 },
  reporter: [["list"]],
  use: {
    baseURL,
    channel: process.env.PW_CHANNEL ?? "msedge",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "desktop", use: { ...devices["Desktop Chrome"], channel: process.env.PW_CHANNEL ?? "msedge" } }],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: `npx next build && npx next start -p ${port}`, url: baseURL, reuseExistingServer: true, timeout: 300_000 },
});
