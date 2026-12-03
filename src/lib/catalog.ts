import { cacheLife, cacheTag } from "next/cache";
import { withSubcategories } from "@/lib/categories";
import { createPublicClient } from "@/lib/supabase/public";
import type {
  Brand,
  Category,
  ProductSize,
  HomeCollection,
  ProductDetail,
  ProductFilter,
  ProductPage,
  ProductSummary,
  ReviewSummary,
  StoreSettings,
} from "@/lib/types";

/**
 * Catalogue reads. Everything here is the same for every visitor, so it is cached
 * and tagged "catalog". When the admin saves anything, the action calls
 * updateTag("catalog") and every page shows the change straight away.
 */
export const CATALOG_TAG = "catalog";
export const PAGE_SIZE = 24;

/** Reviews of one product are cached under their own tag, so a new review refreshes only that product's page. */
export function reviewsTag(mainProductId: number): string {
  return `reviews-${mainProductId}`;
}

const SUMMARY_COLUMNS =
  "id, name, slug, size_label, mrp, price, stock, badge, rating_avg, rating_count, brands(name), product_images(path, alt, sort_order), other_sizes:products!variant_of(count)";

interface SummaryRow {
  id: number;
  name: string;
  slug: string;
  size_label: string | null;
  mrp: number;
  price: number;
  stock: number;
  badge: string | null;
  rating_avg: number | null;
  rating_count: number;
  brands: { name: string } | null;
  product_images: { path: string; alt: string | null; sort_order: number }[];
  other_sizes?: { count: number }[];
}

function toSummary(row: SummaryRow): ProductSummary {
  const first = [...(row.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0];
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    size_label: row.size_label,
    mrp: Number(row.mrp),
    price: Number(row.price),
    stock: row.stock,
    badge: row.badge,
    brand: row.brands?.name ?? null,
    image: first ? { path: first.path, alt: first.alt } : null,
    other_sizes: row.other_sizes?.[0]?.count ?? 0,
    rating_avg: row.rating_avg === null || row.rating_avg === undefined ? null : Number(row.rating_avg),
    rating_count: row.rating_count ?? 0,
  };
}

export async function getSettings(): Promise<StoreSettings> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  const { data, error } = await createPublicClient()
    .from("store_settings")
    .select(
      "store_name, tagline, hero_title, hero_subtitle, hero_image_path, support_phone, support_email, seller_name, seller_city, announcement, announcement_link, shipping_fee, free_shipping_min, low_stock_threshold, cod_enabled, online_payment_enabled, payment_test_mode, delivery_mode, delivery_days_min, delivery_days_max",
    )
    .single();
  if (error) throw new Error(`Could not load store settings: ${error.message}`);
  return {
    ...data,
    shipping_fee: Number(data.shipping_fee),
    free_shipping_min: Number(data.free_shipping_min),
    delivery_mode: data.delivery_mode === "listed" ? "listed" : "everywhere",
  };
}

/**
 * Every category shown in the store, main categories and subcategories together, in menu order.
 * A subcategory whose main category is hidden is left out too.
 */
export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  const publicClient = createPublicClient();
  const [{ data, error }, { data: activeProducts }] = await Promise.all([
    publicClient
      .from("categories")
      .select("id, name, slug, description, image_path, parent_id")
      .eq("is_active", true)
      .is("deleted_at", null)
      .order("sort_order")
      .order("name"),
    publicClient
      .from("products")
      .select("category_id")
      .eq("is_active", true)
      .is("deleted_at", null),
  ]);
  if (error) throw new Error(`Could not load categories: ${error.message}`);
  const withProducts = new Set((activeProducts ?? []).map((p) => p.category_id));
  const activeMains = new Set(data.filter((c) => c.parent_id === null).map((c) => c.id));
  const nonEmptySubs = data.filter((c) => c.parent_id !== null && activeMains.has(c.parent_id) && withProducts.has(c.id));
  const mainsWithSubs = new Set(nonEmptySubs.map((c) => c.parent_id!));
  return data.filter((c) =>
    c.parent_id === null
      ? withProducts.has(c.id) || mainsWithSubs.has(c.id)
      : activeMains.has(c.parent_id) && withProducts.has(c.id),
  );
}

export async function getBrands(): Promise<Brand[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  // Only brands that have something on sale, so the filter never offers an empty choice.
  const { data, error } = await createPublicClient()
    .from("brands")
    .select("id, name, slug, products!inner(id)")
    .eq("is_active", true)
    .eq("products.is_active", true)
    .is("products.deleted_at", null)
    .order("name");
  if (error) throw new Error(`Could not load brands: ${error.message}`);
  return data.map(({ id, name, slug }) => ({ id, name, slug }));
}

/** Escapes the characters that have a special meaning in a Postgres LIKE pattern. */
function likePattern(q: string): string {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

export async function getProducts(filter: ProductFilter = {}): Promise<ProductPage> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);

  const page = Math.max(1, filter.page ?? 1);
  let query = createPublicClient()
    .from("products")
    .select(SUMMARY_COLUMNS, { count: "exact" })
    .eq("is_active", true)
    .is("deleted_at", null)
    .is("variant_of", null); // one card per product; other sizes are chosen on the product page

  if (filter.categoryId) query = query.in("category_id", withSubcategories(await getCategories(), filter.categoryId));
  if (filter.brandIds?.length) query = query.in("brand_id", filter.brandIds);
  if (filter.q) query = query.ilike("name", likePattern(filter.q));
  if (filter.minPrice !== undefined) query = query.gte("price", filter.minPrice);
  if (filter.maxPrice !== undefined) query = query.lte("price", filter.maxPrice);
  if (filter.inStock) query = query.gt("stock", 0);

  switch (filter.sort) {
    case "price-asc":
      query = query.order("price", { ascending: true });
      break;
    case "price-desc":
      query = query.order("price", { ascending: false });
      break;
    case "newest":
      query = query.order("created_at", { ascending: false });
      break;
    case "name":
      query = query.order("name", { ascending: true });
      break;
    case "rating":
      query = query.order("rating_avg", { ascending: false, nullsFirst: false }).order("rating_count", { ascending: false });
      break;
    default:
      query = query.order("is_featured", { ascending: false }).order("category_id").order("price");
  }

  const from = (page - 1) * PAGE_SIZE;
  const { data, error, count } = await query.order("id").range(from, from + PAGE_SIZE - 1);
  // Asking for a page past the end is not an error: there is simply nothing on it.
  if (error?.code === "PGRST103") return { items: [], total: 0, page, pageSize: PAGE_SIZE };
  if (error) throw new Error(`Could not load products: ${error.message}`);
  return {
    items: (data as unknown as SummaryRow[]).map(toSummary),
    total: count ?? 0,
    page,
    pageSize: PAGE_SIZE,
  };
}

export async function getProductBySlug(slug: string): Promise<ProductDetail | null> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  const { data, error } = await createPublicClient()
    .from("products")
    .select(
      "id, name, slug, size_label, mrp, price, stock, badge, rating_avg, rating_count, description, highlights, specs, how_to_use, sku, barcode, variant_of, brands(name, slug), categories(name, slug), product_images(path, alt, sort_order)",
    )
    .eq("slug", slug)
    .eq("is_active", true)
    .is("deleted_at", null)
    .maybeSingle();
  if (error) throw new Error(`Could not load the product: ${error.message}`);
  if (!data) return null;

  const row = data as unknown as SummaryRow & {
    variant_of: number | null;
    description: string | null;
    highlights: string | null;
    specs: string | null;
    how_to_use: string | null;
    sku: string | null;
    barcode: string | null;
    brands: { name: string; slug: string } | null;
    categories: { name: string; slug: string };
  };
  const images = [...row.product_images]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map(({ path, alt }) => ({ path, alt }));
  // Another size of a product borrows any text it has not been given from the main product,
  // so the owner writes the key points and details once.
  let text = { description: row.description, highlights: row.highlights, specs: row.specs, how_to_use: row.how_to_use };
  if (row.variant_of && Object.values(text).some((value) => !value)) {
    const { data: main } = await createPublicClient()
      .from("products")
      .select("description, highlights, specs, how_to_use")
      .eq("id", row.variant_of)
      .maybeSingle();
    if (main) {
      text = {
        description: text.description || main.description,
        highlights: text.highlights || main.highlights,
        specs: text.specs || main.specs,
        how_to_use: text.how_to_use || main.how_to_use,
      };
    }
  }

  return {
    ...toSummary(row),
    main_id: row.variant_of ?? row.id,
    ...text,
    sku: row.sku,
    barcode: row.barcode,
    images,
    category: row.categories,
    brand_slug: row.brands?.slug ?? null,
    sizes: await getProductSizes(row.variant_of ?? row.id),
  };
}

/** Every size on sale of the product group led by `mainId`, cheapest first. Empty when there is only one. */
async function getProductSizes(mainId: number): Promise<ProductSize[]> {
  const { data, error } = await createPublicClient()
    .from("products")
    .select("id, slug, size_label, price, mrp, stock")
    .eq("is_active", true)
    .is("deleted_at", null)
    .or(`id.eq.${mainId},variant_of.eq.${mainId}`)
    .order("price")
    .order("id");
  if (error) throw new Error(`Could not load the sizes: ${error.message}`);
  if (data.length < 2) return [];
  return data.map((s) => ({ ...s, price: Number(s.price), mrp: Number(s.mrp) }));
}

const NO_REVIEWS: ReviewSummary = { count: 0, average: null, stars: { "1": 0, "2": 0, "3": 0, "4": 0, "5": 0 }, reviews: [] };

/** The visible reviews of a product (all its sizes together), newest first, with the figures above them. */
export async function getProductReviews(mainProductId: number): Promise<ReviewSummary> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG, reviewsTag(mainProductId));
  const { data, error } = await createPublicClient().rpc("get_product_reviews", { p_product_id: mainProductId, p_limit: 50 });
  if (error) throw new Error(`Could not load reviews: ${error.message}`);
  const summary = data as unknown as Partial<ReviewSummary> | null;
  if (!summary) return NO_REVIEWS;
  return {
    count: Number(summary.count ?? 0),
    average: summary.average === null || summary.average === undefined ? null : Number(summary.average),
    stars: { ...NO_REVIEWS.stars, ...summary.stars },
    reviews: summary.reviews ?? [],
  };
}

/** Other products from the same category, for the "More from this aisle" shelf (never another size of this one). */
export async function getRelatedProducts(categorySlug: string, excludeIds: number[]): Promise<ProductSummary[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  const categories = await getCategories();
  const category = categories.find((c) => c.slug === categorySlug);
  if (!category) return [];
  const { data, error } = await createPublicClient()
    .from("products")
    .select(SUMMARY_COLUMNS)
    .eq("is_active", true)
    .is("deleted_at", null)
    .eq("category_id", category.id)
    .is("variant_of", null)
    .not("id", "in", `(${excludeIds.join(",")})`)
    .order("price")
    .limit(6);
  if (error) throw new Error(`Could not load related products: ${error.message}`);
  return (data as unknown as SummaryRow[]).map(toSummary);
}

/** The product groups the admin chose to show on the home page. */
export async function getHomeCollections(): Promise<HomeCollection[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  const { data, error } = await createPublicClient()
    .from("collections")
    .select(`title, slug, collection_products(sort_order, products(${SUMMARY_COLUMNS}, is_active, deleted_at))`)
    .eq("is_active", true)
    .eq("show_on_home", true)
    .order("sort_order");
  if (error) throw new Error(`Could not load home page shelves: ${error.message}`);

  type Row = {
    title: string;
    slug: string;
    collection_products: { sort_order: number; products: (SummaryRow & { is_active: boolean; deleted_at: string | null }) | null }[];
  };
  return (data as unknown as Row[])
    .map((c) => ({
      title: c.title,
      slug: c.slug,
      products: [...c.collection_products]
        .sort((a, b) => a.sort_order - b.sort_order)
        .flatMap((cp) => (cp.products && cp.products.is_active && cp.products.deleted_at === null ? [toSummary(cp.products)] : [])),
    }))
    .filter((c) => c.products.length > 0);
}

/** Every product slug, for the sitemap and for prerendering product pages. */
export async function getAllProductSlugs(): Promise<{ slug: string; updated_at: string }[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  const { data, error } = await createPublicClient()
    .from("products")
    .select("slug, updated_at")
    .eq("is_active", true)
    .is("deleted_at", null)
    .order("id");
  if (error) throw new Error(`Could not load product list: ${error.message}`);
  return data;
}

export interface SearchSuggestions {
  categories: { name: string; slug: string }[];
  products: { name: string; slug: string; size_label: string | null; price: number; image: string | null }[];
}

/** A few matching categories and products for the search box, while the shopper types. */
export async function getSearchSuggestions(q: string): Promise<SearchSuggestions> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  const term = q.trim().slice(0, 60);
  if (term.length < 3) return { categories: [], products: [] };
  const [categories, { data, error }] = await Promise.all([
    getCategories(),
    createPublicClient()
      .from("products")
      .select("name, slug, size_label, price, brands(name), product_images(path, sort_order)")
      .eq("is_active", true)
      .is("deleted_at", null)
      .is("variant_of", null)
      .ilike("name", likePattern(term))
      .order("is_featured", { ascending: false })
      .order("name")
      .limit(6),
  ]);
  if (error) throw new Error(`Could not search: ${error.message}`);
  const lower = term.toLowerCase();
  return {
    categories: categories
      .filter((c) => c.name.toLowerCase().includes(lower))
      .slice(0, 3)
      .map(({ name, slug }) => ({ name, slug })),
    products: data.map((row) => {
      const first = [...row.product_images].sort((a, b) => a.sort_order - b.sort_order)[0];
      return {
        name: row.brands?.name ? `${row.brands.name} ${row.name}` : row.name,
        slug: row.slug,
        size_label: row.size_label,
        price: Number(row.price),
        image: first?.path ?? null,
      };
    }),
  };
}
