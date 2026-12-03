import path from "node:path";
import { defineConfig } from "vitest/config";

// Unit tests for plain logic (formatting, validation, category helpers) in `*.test.ts`,
// and component tests (React Testing Library) in `*.test.tsx`.
// A component test starts with the line `// @vitest-environment jsdom` to get a pretend browser.
// Run:  npm run test:unit        Coverage report:  npm run test:coverage
// The browser tests in e2e/ are separate (Playwright, `npm run test:e2e`).
export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname, "src") },
  },
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
    environment: "node",
    setupFiles: ["testing/config/vitest.setup.ts"],
    env: {
      // Placeholder values so src/lib/env.ts loads. Unit tests never talk to the database.
      NEXT_PUBLIC_SUPABASE_URL: "https://unit-test.invalid",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "unit-test-key",
    },
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"], // lcov is what SonarQube reads
      reportsDirectory: "coverage",
      // Coverage is measured for plain logic only. Pages, components and server actions are
      // exercised by the browser tests, which a unit-test coverage tool cannot see.
      include: ["src/lib/**/*.ts"],
      exclude: ["src/lib/**/*.test.ts", "src/lib/types.ts", "src/lib/supabase/**", "src/lib/actions/**"],
    },
  },
});
