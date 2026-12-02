import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Listing, ListingSkeleton, type RawSearchParams } from "@/components/shop/listing";
import { getCategories } from "@/lib/catalog";
import { cn } from "@/lib/utils";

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

/** Name, description and subcategory chips. Depends only on the address, so it shows at once. */
async function CategoryHeader({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const categories = await getCategories();
  const category = categories.find((c) => c.slug === slug);
  if (!category) notFound();
  // On a main category: its subcategories. On a subcategory: its main category and the others beside it.
  const main = category.parent_id ? categories.find((c) => c.id === category.parent_id) : category;
  const subcategories = main ? categories.filter((c) => c.parent_id === main.id) : [];
  const chip = "inline-flex h-9 items-center whitespace-nowrap rounded-full border px-3.5 text-sm font-medium hover:no-underline";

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
        {main && main.id !== category.id && (
          <>
            <span aria-hidden> / </span>
            <Link href={`/category/${main.slug}`} className="hover:text-primary hover:underline">
              {main.name}
            </Link>
          </>
        )}
      </nav>
      <h1 className="text-3xl font-bold sm:text-4xl">{category.name}</h1>
      {category.description && <p className="mt-2 max-w-2xl text-muted-foreground">{category.description}</p>}
      {main && subcategories.length > 0 && (
        <nav aria-label={`${main.name} subcategories`} className="mt-5">
          <ul className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
            {[{ ...main, name: `All ${main.name}` }, ...subcategories].map((c) => (
              <li key={c.id}>
                {/* Moving between a category and its subcategories is the common step here, so those pages are fetched ahead. */}
                <Link
                  href={`/category/${c.slug}`}
                  prefetch
                  aria-current={c.id === category.id ? "page" : undefined}
                  className={cn(chip, c.id === category.id ? "border-primary bg-primary text-primary-foreground" : "bg-card text-ink hover:border-primary")}
                >
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  );
}

/** The products. Reads the filters from the address, so it is rendered for each request. */
async function CategoryProducts({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const { slug } = await params;
  const category = (await getCategories()).find((c) => c.slug === slug);
  if (!category) return null; // the heading above already answers "not found"
  return <Listing searchParams={await searchParams} basePath={`/category/${category.slug}`} fixedCategorySlug={category.slug} />;
}

function HeaderSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading category">
      <div className="h-4 w-40 rounded bg-secondary" />
      <div className="mt-4 h-9 w-64 rounded bg-secondary" />
    </div>
  );
}

export default function CategoryPage({ params, searchParams }: PageProps<"/category/[slug]">) {
  return (
    <div className="shell py-8">
      <Suspense fallback={<HeaderSkeleton />}>
        <CategoryHeader params={params} />
      </Suspense>
      <div className="mt-6">
        <Suspense fallback={<ListingSkeleton />}>
          <CategoryProducts params={params} searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
