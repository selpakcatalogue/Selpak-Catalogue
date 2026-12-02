import type { Brand, Category, ProductFilter, ProductSort } from "@/lib/types";

/**
 * The product list reads its filters from the page address. The page and the
 * "show more" request both parse them here, so they can never disagree.
 */
export type RawSearchParams = Record<string, string | string[] | undefined>;

export const SORTS: { value: ProductSort; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "rating", label: "Top rated" },
  { value: "newest", label: "Newest first" },
  { value: "name", label: "Name: A to Z" },
];

/** A link to "?page=N" shows everything up to that page at once; this is the most it will load in one go. */
export const MAX_PAGES_AT_ONCE = 8;

export interface ListingParams {
  q?: string;
  category?: Category;
  selectedBrands: Brand[];
  minPrice?: number;
  maxPrice?: number;
  inStock: boolean;
  sort: ProductSort;
  /** How many pages of products the address asks for (1 or more). */
  page: number;
  /** Everything except the page, ready for getProducts(). */
  filter: ProductFilter;
}

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function all(value: string | string[] | undefined): string[] {
  if (value === undefined) return [];
  return (Array.isArray(value) ? value : [value]).filter(Boolean);
}

function positiveNumber(value: string | undefined): number | undefined {
  if (!value) return undefined;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 && n < 1_000_000 ? n : undefined;
}

/** The same shape Next.js gives a page, built from a request address. */
export function rawFromUrl(params: URLSearchParams): RawSearchParams {
  const raw: RawSearchParams = {};
  for (const key of new Set(params.keys())) {
    const values = params.getAll(key);
    raw[key] = values.length > 1 ? values : values[0];
  }
  return raw;
}

export function parseListingParams(
  raw: RawSearchParams,
  categories: Category[],
  brands: Brand[],
  fixedCategorySlug?: string,
): ListingParams {
  const q = first(raw.q)?.trim().slice(0, 80) || undefined;
  const categorySlug = fixedCategorySlug ?? first(raw.category);
  const category = categorySlug ? categories.find((c) => c.slug === categorySlug) : undefined;
  const brandSlugs = all(raw.brand);
  const selectedBrands = brands.filter((b) => brandSlugs.includes(b.slug));
  const minPrice = positiveNumber(first(raw.min));
  const maxPrice = positiveNumber(first(raw.max));
  const inStock = first(raw.stock) === "1";
  const sort = SORTS.find((s) => s.value === first(raw.sort))?.value ?? "featured";
  const page = Math.min(10_000, Math.max(1, Math.floor(positiveNumber(first(raw.page)) ?? 1)));

  return {
    q,
    category,
    selectedBrands,
    minPrice,
    maxPrice,
    inStock,
    sort,
    page,
    filter: {
      categoryId: category?.id,
      brandIds: selectedBrands.length ? selectedBrands.map((b) => b.id) : undefined,
      q,
      minPrice,
      maxPrice,
      inStock: inStock || undefined,
      sort,
    },
  };
}

/**
 * The filters as a query string (no leading "?"). A category page keeps its category in the
 * path, so its own links leave it out, while the "show more" request has to carry it.
 */
export function listingQuery(parsed: ListingParams, options: { withCategory: boolean; page?: number }): string {
  const params = new URLSearchParams();
  if (parsed.q) params.set("q", parsed.q);
  if (options.withCategory && parsed.category) params.set("category", parsed.category.slug);
  parsed.selectedBrands.forEach((b) => params.append("brand", b.slug));
  if (parsed.minPrice !== undefined) params.set("min", String(parsed.minPrice));
  if (parsed.maxPrice !== undefined) params.set("max", String(parsed.maxPrice));
  if (parsed.inStock) params.set("stock", "1");
  if (parsed.sort !== "featured") params.set("sort", parsed.sort);
  if (options.page && options.page > 1) params.set("page", String(options.page));
  return params.toString();
}

/** How many pages there are for this many products. Never less than 1. */
export function pageCount(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize));
}
