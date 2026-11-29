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
  StoreSettings,
} from "@/lib/types";

/**
 * Catalogue reads. Everything here is the same for every visitor, so it is cached
 * and tagged "catalog". When the admin saves anything, the action calls
 * updateTag("catalog") and every page shows the change straight away.
 */
export const CATALOG_TAG = "catalog";
export const PAGE_SIZE = 24;

const SUMMARY_COLUMNS =
  "id, name, slug, size_label, mrp, price, stock, badge, brands(name), product_images(path, alt, sort_order), other_sizes:products!variant_of(count)";

interface SummaryRow {
  id: number;
  name: string;
  slug: string;
  size_label: string | null;
  mrp: number;
  price: number;
  stock: number;
  badge: string | null;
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
  };
}

export async function getSettings(): Promise<StoreSettings> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  const { data, error } = await createPublicClient()
    .from("store_settings")
    .select(
      "store_name, tagline, hero_title, hero_subtitle, hero_image_path, support_phone, support_email, seller_name, seller_city, announcement, announcement_link, shipping_fee, free_shipping_min, low_stock_threshold, cod_enabled, online_payment_enabled, payment_test_mode",
    )
    .single();
  if (error) throw new Error(`Could not load store settings: ${error.message}`);
  return { ...data, shipping_fee: Number(data.shipping_fee), free_shipping_min: Number(data.free_shipping_min) };
}

/**
 * Every category shown in the store, main categories and subcategories together, in menu order.
 * A subcategory whose main category is hidden is left out too.
 */
export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOG_TAG);
  const { data, error } = await createPublicClient()
    .from("categories")
    .select("id, name, slug, description, image_path, parent_id")
    .eq("is_active", true)
    .order("sort_order")
    .order("name");
  if (error) throw new Error(`Could not load categories: ${error.message}`);
  const shown = new Set(data.filter((c) => c.parent_id === null).map((c) => c.id));
  return data.filter((c) => c.parent_id === null || shown.has(c.parent_id));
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
    default:
      query = query.order("is_featured", { ascending: false }).order("category_id").order("price");
  }

  const from = (page - 1) * PAGE_SIZE;
  const { data, error, count } = await query.order("id").range(from, from + PAGE_SIZE - 1);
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
      "id, name, slug, size_label, mrp, price, stock, badge, description, sku, barcode, variant_of, brands(name, slug), categories(name, slug), product_images(path, alt, sort_order)",
    )
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();
  if (error) throw new Error(`Could not load the product: ${error.message}`);
  if (!data) return null;

  const row = data as unknown as SummaryRow & {
    variant_of: number | null;
    description: string | null;
    sku: string | null;
    barcode: string | null;
    brands: { name: string; slug: string } | null;
    categories: { name: string; slug: string };
  };
  const images = [...row.product_images]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map(({ path, alt }) => ({ path, alt }));
  return {
    ...toSummary(row),
    description: row.description,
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
    .or(`id.eq.${mainId},variant_of.eq.${mainId}`)
    .order("price")
    .order("id");
  if (error) throw new Error(`Could not load the sizes: ${error.message}`);
  if (data.length < 2) return [];
  return data.map((s) => ({ ...s, price: Number(s.price), mrp: Number(s.mrp) }));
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
    .select(`title, slug, collection_products(sort_order, products(${SUMMARY_COLUMNS}, is_active))`)
    .eq("is_active", true)
    .eq("show_on_home", true)
    .order("sort_order");
  if (error) throw new Error(`Could not load home page shelves: ${error.message}`);

  type Row = {
    title: string;
    slug: string;
    collection_products: { sort_order: number; products: (SummaryRow & { is_active: boolean }) | null }[];
  };
  return (data as unknown as Row[])
    .map((c) => ({
      title: c.title,
      slug: c.slug,
      products: [...c.collection_products]
        .sort((a, b) => a.sort_order - b.sort_order)
        .flatMap((cp) => (cp.products && cp.products.is_active ? [toSummary(cp.products)] : [])),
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
  cacheLife("minutes");
  cacheTag(CATALOG_TAG);
  const term = q.trim().slice(0, 60);
  if (term.length < 2) return { categories: [], products: [] };
  const [categories, { data, error }] = await Promise.all([
    getCategories(),
    createPublicClient()
      .from("products")
      .select("name, slug, size_label, price, brands(name), product_images(path, sort_order)")
      .eq("is_active", true)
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
