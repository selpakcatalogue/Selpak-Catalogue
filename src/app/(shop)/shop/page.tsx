import type { Metadata } from "next";
import { Suspense } from "react";
import { Listing, ListingSkeleton, type RawSearchParams } from "@/components/shop/listing";

export const metadata: Metadata = {
  title: "All products",
  description: "Browse every product in the store. Filter by category, brand and price.",
  alternates: { canonical: "/shop" },
};

async function Results({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return <Listing searchParams={await searchParams} basePath="/shop" />;
}

export default function ShopPage({ searchParams }: PageProps<"/shop">) {
  return (
    <div className="shell py-8">
      <h1 className="mb-6 text-3xl font-bold sm:text-4xl">All products</h1>
      <Suspense fallback={<ListingSkeleton />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
