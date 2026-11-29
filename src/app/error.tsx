"use client";

import Link from "next/link";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main id="main" className="shell flex flex-1 flex-col items-start justify-center py-20">
      <h1 className="text-4xl font-bold">This page could not load</h1>
      <p className="mt-4 max-w-md text-lg text-muted-foreground">Check your internet connection, then try again. Your cart is safe.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <button type="button" onClick={() => retry()} className="inline-flex h-12 items-center rounded-full bg-primary px-7 font-semibold text-primary-foreground hover:bg-primary/90">
          Try again
        </button>
        <Link href="/" className="inline-flex h-12 items-center rounded-full border border-input px-7 font-semibold hover:bg-secondary">
          Go to the home page
        </Link>
      </div>
    </main>
  );
}
