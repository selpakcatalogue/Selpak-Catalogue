import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Listing, ListingSkeleton, type RawSearchParams } from "@/components/shop/listing";
import { getCategories } from "@/lib/catalog";

export async function generateStaticParams() {
  const categories = await getCategories();
  // Cache Components needs at least one entry; new categories are rendered on first visit.
  return categories.length ? categories.map((c) => ({ slug: c.slug })) : [{ slug: "all" }];
}

export async function generateMetadata({ params }: PageProps<"/category/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const category = (await getCategories()).find((c) => c.slug === slug);
  if (!category) return { title: "Category not found" };
  return {
    title: category.name,
    description: category.description ?? `Shop ${category.name} online.`,
    alternates: { canonical: `/category/${category.slug}` },
  };
}

async function CategoryContent({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const { slug } = await params;
  const category = (await getCategories()).find((c) => c.slug === slug);
  if (!category) notFound();

  return (
    <>
      <nav aria-label="Breadcrumb" className="mb-3 text-sm text-muted-foreground">
        <Link href="/" className="hover:text-primary hover:underline">
          Home
        </Link>
        <span aria-hidden> / </span>
        <Link href="/shop" className="hover:text-primary hover:underline">
          All products
        </Link>
      </nav>
      <h1 className="text-3xl font-bold sm:text-4xl">{category.name}</h1>
      {category.description && <p className="mt-2 max-w-2xl text-muted-foreground">{category.description}</p>}
      <div className="mt-6">
        <Listing searchParams={await searchParams} basePath={`/category/${category.slug}`} fixedCategorySlug={category.slug} />
      </div>
    </>
  );
}

export default function CategoryPage({ params, searchParams }: PageProps<"/category/[slug]">) {
  return (
    <div className="shell py-8">
      <Suspense fallback={<ListingSkeleton />}>
        <CategoryContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
