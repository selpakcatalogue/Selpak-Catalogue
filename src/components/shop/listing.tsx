import Link from "next/link";
import { categoryOptions } from "@/lib/categories";
import { getBrands, getCategories, getProducts } from "@/lib/catalog";
import { listingQuery, MAX_PAGES_AT_ONCE, pageCount, parseListingParams, SORTS, type RawSearchParams } from "@/lib/listing-params";
import { FilterPanel } from "./filter-panel";
import { ProductGrid } from "./product-grid";
import { SortSelect } from "./sort-select";

export type { RawSearchParams };

const field = "h-10 w-full rounded-md border border-input bg-card px-3 text-sm";

/**
 * Product list with filters. The filters are a plain GET form, so they work
 * without JavaScript and every filtered view has its own shareable address.
 */
export async function Listing({
  searchParams,
  basePath,
  fixedCategorySlug,
}: {
  searchParams: RawSearchParams;
  basePath: string;
  fixedCategorySlug?: string;
}) {
  const [categories, brands] = await Promise.all([getCategories(), getBrands()]);
  const parsed = parseListingParams(searchParams, categories, brands, fixedCategorySlug);
  const { q, category, selectedBrands, minPrice, maxPrice, inStock, sort } = parsed;
  const brandSlugs = selectedBrands.map((b) => b.slug);

  // A link to "?page=3" shows the first three pages together, so "Show more products" can be
  // shared, reloaded and reached with the Back button.
  const result = await getProducts({ ...parsed.filter, page: 1 });
  const loadedPages = Math.min(parsed.page, pageCount(result.total, result.pageSize), MAX_PAGES_AT_ONCE);
  const later = await Promise.all(Array.from({ length: loadedPages - 1 }, (_, index) => getProducts({ ...parsed.filter, page: index + 2 })));
  const items = [...result.items, ...later.flatMap((page) => page.items)];
  const linkQuery = listingQuery(parsed, { withCategory: !fixedCategorySlug });

  const filtered = Boolean(q || (!fixedCategorySlug && category) || selectedBrands.length || minPrice !== undefined || maxPrice !== undefined || inStock);
  const activeCount =
    (!fixedCategorySlug && category ? 1 : 0) + selectedBrands.length + (minPrice !== undefined || maxPrice !== undefined ? 1 : 0) + (inStock ? 1 : 0) + (sort !== "featured" ? 1 : 0);

  return (
    <div className="grid gap-8 lg:grid-cols-[15rem_1fr]">
      <FilterPanel activeCount={activeCount}>
      <form action={basePath} className="panel space-y-5 p-[18px]" aria-label="Filter products">
        {q && <input type="hidden" name="q" value={q} />}

        {!fixedCategorySlug && (
          <div>
            <label htmlFor="filter-category" className="mb-1.5 block text-sm font-semibold">
              Category
            </label>
            <select id="filter-category" name="category" defaultValue={category?.slug ?? ""} className={field}>
              <option value="">All categories</option>
              {categoryOptions(categories).map((option) => (
                <option key={option.id} value={categories.find((c) => c.id === option.id)?.slug}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {brands.length > 1 && (
          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold">Brand</legend>
            <div className="space-y-1.5">
              {brands.map((b) => (
                <label key={b.id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="brand" value={b.slug} defaultChecked={brandSlugs.includes(b.slug)} className="size-4 accent-primary" />
                  {b.name}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">Price (₹)</legend>
          <div className="flex items-center gap-2">
            <label className="sr-only" htmlFor="filter-min">
              Lowest price
            </label>
            <input id="filter-min" name="min" type="number" inputMode="numeric" min={0} placeholder="From" defaultValue={minPrice ?? ""} className={field} />
            <span aria-hidden>to</span>
            <label className="sr-only" htmlFor="filter-max">
              Highest price
            </label>
            <input id="filter-max" name="max" type="number" inputMode="numeric" min={0} placeholder="To" defaultValue={maxPrice ?? ""} className={field} />
          </div>
        </fieldset>

        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" name="stock" value="1" defaultChecked={inStock} className="size-4 accent-primary" />
          In stock only
        </label>

        <div>
          <label htmlFor="filter-sort" className="mb-1.5 block text-sm font-semibold">
            Sort by
          </label>
          <SortSelect id="filter-sort" defaultValue={sort} options={SORTS} className={field} />
        </div>

        <div className="flex items-center gap-4">
          <button type="submit" className="h-10 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
            Apply filters
          </button>
          {filtered && (
            <Link href={basePath} className="text-sm font-medium text-primary underline-offset-4 hover:underline">
              Clear all
            </Link>
          )}
        </div>
      </form>
      </FilterPanel>

      <section>
        <p className="mb-4 text-sm text-muted-foreground" role="status">
          {result.total === 0
            ? "No products match"
            : `${result.total} ${result.total === 1 ? "product" : "products"}${q ? ` for "${q}"` : ""}`}
        </p>

        {result.total === 0 ? (
          <div className="panel px-6 py-12 text-center">
            <p className="font-heading text-xl font-semibold">{fixedCategorySlug && !filtered ? "Products are coming soon" : "Nothing on this shelf yet"}</p>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
              {q
                ? "Check the spelling or try a shorter word."
                : fixedCategorySlug && !filtered
                  ? "This category is new. Its products will be listed here shortly."
                  : "Remove a filter to see more products."}
            </p>
            <Link href="/shop" className="mt-5 inline-flex h-10 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
              See all products
            </Link>
          </div>
        ) : (
          <ProductGrid
            key={`${basePath}?${linkQuery}`}
            initialItems={items}
            total={result.total}
            loadedPages={loadedPages}
            pageSize={result.pageSize}
            basePath={basePath}
            linkQuery={linkQuery}
            apiQuery={listingQuery(parsed, { withCategory: true })}
            eagerCount={8}
            className="lg:grid-cols-3 xl:grid-cols-4"
          />
        )}
      </section>
    </div>
  );
}

export function ListingSkeleton() {
  return (
    <div className="grid gap-8 lg:grid-cols-[15rem_1fr]" aria-busy="true" aria-label="Loading products">
      <div className="hidden h-80 panel lg:block" />
      <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="aspect-[3/4] panel" />
        ))}
      </div>
    </div>
  );
}
