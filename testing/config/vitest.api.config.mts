import { defineConfig } from "vitest/config";

// HTTP tests (Supertest) against a RUNNING site. They only read public pages and the search API.
// Start the site first:  npx next build && npx next start -p 3200
// Run:                   npm run test:api
// Another address:       TEST_BASE_URL=http://localhost:3000 npm run test:api
export default defineConfig({
  test: {
    include: ["testing/api/**/*.test.ts"],
    environment: "node",
    testTimeout: 30_000,
  },
});
