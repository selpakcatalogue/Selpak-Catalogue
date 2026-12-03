import { Check } from "lucide-react";

const STEPS = ["Cart", "Address", "Payment", "Done"];

/** The progress bar at the top of checkout, like other shopping apps. `current` is 0-based. */
export function CheckoutSteps({ current }: { current: number }) {
  return (
    <ol className="mb-8 flex items-center gap-2 text-sm font-semibold" aria-label="Checkout steps">
      {STEPS.map((step, index) => {
        const done = index < current;
        const on = index === current;
        return (
          <li key={step} className="flex flex-1 items-center gap-2 last:flex-none" aria-current={on ? "step" : undefined}>
            <span
              className={`grid size-7 shrink-0 place-items-center rounded-full text-xs ${done ? "bg-success text-white" : on ? "bg-primary text-primary-foreground" : "bg-border text-foreground"}`}
            >
              {done ? <Check className="size-4" aria-hidden /> : index + 1}
            </span>
            <span className={`text-[11px] sm:text-sm ${on ? "text-ink" : "text-muted-foreground"}`}>{step}</span>
            {index < STEPS.length - 1 && <span className={`h-0.5 flex-1 rounded ${done ? "bg-success" : "bg-border"}`} aria-hidden />}
          </li>
        );
      })}
    </ol>
  );
}
