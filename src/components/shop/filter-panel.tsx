"use client";

import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";

/** On phones the filters sit behind a button so products come first; on large screens they are always open. */
export function FilterPanel({ children, activeCount }: { children: React.ReactNode; activeCount: number }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="lg:sticky lg:top-36 lg:self-start">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls="filter-panel"
        className="inline-flex h-10 items-center gap-2 rounded-full border border-input px-4 text-sm font-semibold hover:bg-secondary lg:hidden"
      >
        <SlidersHorizontal className="size-4" aria-hidden />
        Filter and sort
        {activeCount > 0 && <span className="tabular rounded-full bg-primary px-2 text-xs text-primary-foreground">{activeCount}</span>}
      </button>
      <div id="filter-panel" className={`${open ? "mt-4 block" : "hidden"} lg:mt-0 lg:block`}>
        {children}
      </div>
    </div>
  );
}
