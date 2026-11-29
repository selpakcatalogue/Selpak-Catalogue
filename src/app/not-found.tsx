import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="shell flex flex-1 flex-col items-start justify-center py-20">
      <h1 className="text-4xl font-bold sm:text-5xl">This page is not on our shelves</h1>
      <p className="mt-4 max-w-md text-lg text-muted-foreground">The link may be old, or the product is no longer sold.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/shop" className="inline-flex h-12 items-center rounded-full bg-primary px-7 font-semibold text-primary-foreground hover:bg-primary/90">
          See all products
        </Link>
        <Link href="/" className="inline-flex h-12 items-center rounded-full border border-input px-7 font-semibold hover:bg-secondary">
          Go to the home page
        </Link>
      </div>
    </main>
  );
}
