import { defineConfig } from "cypress";

// Cypress is a second browser-test tool, next to Playwright (`e2e/`). The main suite stays in Playwright;
// this holds a few smoke tests so the store is also checked by a different engine.
//
// Start the site first:  npx next build && npx next start -p 3200
// Run headless in Edge:  npm run test:cypress
// Open the Cypress app:  npm run cypress:open
export default defineConfig({
  e2e: {
    baseUrl: process.env.TEST_BASE_URL ?? "http://localhost:3200",
    specPattern: "cypress/e2e/**/*.cy.ts",
    supportFile: "cypress/support/e2e.ts",
    video: false,
    screenshotOnRunFailure: true,
    defaultCommandTimeout: 15_000,
    pageLoadTimeout: 90_000,
  },
});
