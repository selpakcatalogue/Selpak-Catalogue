"use client";

import Link from "next/link";

export default function AdminErrorPage({ reset }: { error: unknown; reset: () => void }) {
  return (
    <main id="main" className="shell flex flex-1 flex-col items-start justify-center py-20">
      <h1 className="text-3xl font-bold">Could not load this admin page</h1>
      <p className="mt-3 max-w-md text-muted-foreground">Check your connection or sign-in status, then try again.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" onClick={() => reset()} className="inline-flex h-11 items-center rounded-full bg-primary px-6 font-semibold text-primary-foreground hover:bg-primary/90">
          Try again
        </button>
        <Link href="/admin/dashboard" className="inline-flex h-11 items-center rounded-full border border-input px-6 font-semibold hover:bg-secondary">
          Back to dashboard
        </Link>
      </div>
    </main>
  );
}
