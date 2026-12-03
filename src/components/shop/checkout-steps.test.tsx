// @vitest-environment jsdom
// The matcher import also lives in testing/config/vitest.setup.ts; it is repeated here so the
// types are found when the testing folder is left out (Vercel's build skips it).
import "@testing-library/jest-dom/vitest";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CheckoutSteps } from "./checkout-steps";

describe("CheckoutSteps", () => {
  it("lists the four checkout steps in order", () => {
    render(<CheckoutSteps current={0} />);
    const steps = within(screen.getByRole("list", { name: "Checkout steps" })).getAllByRole("listitem");
    expect(steps.map((step) => step.textContent)).toEqual(["1Cart", "2Address", "3Payment", "4Done"]);
  });

  it("marks only the current step for screen readers", () => {
    render(<CheckoutSteps current={1} />);
    const steps = screen.getAllByRole("listitem");
    expect(steps[1]).toHaveAttribute("aria-current", "step");
    expect(steps.filter((step) => step.hasAttribute("aria-current"))).toHaveLength(1);
  });

  it("replaces the number of a finished step with a tick", () => {
    render(<CheckoutSteps current={2} />);
    const steps = screen.getAllByRole("listitem");
    // Steps before the current one show a tick icon instead of "1", "2".
    expect(steps[0]).toHaveTextContent(/^Cart$/);
    expect(steps[1]).toHaveTextContent(/^Address$/);
    expect(steps[2]).toHaveTextContent("3Payment");
  });
});
