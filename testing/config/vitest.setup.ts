// Runs before every Vitest file.
// Adds the DOM matchers (toBeInTheDocument, toHaveAttribute, ...) and unmounts components
// after each test. Both are harmless in the plain-logic tests that run without a DOM.
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  if (typeof document !== "undefined") cleanup();
});
