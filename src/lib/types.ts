// Shapes the storefront works with. They mirror the Supabase tables but carry only what pages need.

export interface StoreSettings {
  store_name: string;
  tagline: string | null;
  hero_title: string | null;
  hero_subtitle: string | null;
  hero_image_path: string | null;
  support_phone: string | null;
  support_email: string | null;
  seller_name: string | null;
  seller_city: string | null;
  announcement: string | null;
  announcement_link: string | null;
  shipping_fee: number;
  free_shipping_min: number;
  /** A product with this many or fewer left counts as running low. */
  low_stock_threshold: number;
  cod_enabled: boolean;
  online_payment_enabled: boolean;
  payment_test_mode: boolean;
  /** "everywhere": every PIN code unless a rule says no. "listed": only PIN codes with a rule. */
  delivery_mode: "everywhere" | "listed";
  delivery_days_min: number;
  delivery_days_max: number;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  image_path: string | null;
  /** The main category this one sits under; null for a main category. */
  parent_id: number | null;
}

/** A main category with the subcategories under it, for menus. */
export interface CategoryGroup extends Category {
  children: Category[];
}

export interface Brand {
  id: number;
  name: string;
  slug: string;
}

export interface ProductImage {
  path: string;
  alt: string | null;
}

/** A product as shown on shelves, in the cart and in search results. */
export interface ProductSummary {
  id: number;
  name: string;
  slug: string;
  size_label: string | null;
  mrp: number;
  price: number;
  stock: number;
  badge: string | null;
  brand: string | null;
  image: ProductImage | null;
  /** How many other sizes of this product are on sale (0 when it comes in one size). */
  other_sizes: number;
  /** Average of the visible reviews, one decimal; null until the first review. */
  rating_avg: number | null;
  rating_count: number;
}

/** One size of a product, for the size buttons on the product page. */
export interface ProductSize {
  id: number;
  slug: string;
  size_label: string | null;
  price: number;
  mrp: number;
  stock: number;
}

export interface ProductDetail extends ProductSummary {
  /** The product its reviews are kept on: itself, or the main product when this is another size. */
  main_id: number;
  description: string | null;
  /** Key points, one per line. */
  highlights: string | null;
  /** Extra details, one "Label: Value" per line. */
  specs: string | null;
  how_to_use: string | null;
  sku: string | null;
  barcode: string | null;
  images: ProductImage[];
  category: { name: string; slug: string };
  brand_slug: string | null;
  /** Every size of this product that is on sale, this one included, cheapest first. Empty for a single-size product. */
  sizes: ProductSize[];
}

export type ProductSort = "featured" | "price-asc" | "price-desc" | "newest" | "name" | "rating";

export interface ProductFilter {
  categoryId?: number;
  brandIds?: number[];
  q?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  sort?: ProductSort;
  page?: number;
}

export interface ProductPage {
  items: ProductSummary[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Review {
  id: number;
  rating: number;
  body: string | null;
  author_name: string;
  created_at: string;
}

/** A product's visible reviews with the figures shown above them. */
export interface ReviewSummary {
  count: number;
  average: number | null;
  /** How many reviews gave 5, 4, 3, 2 and 1 stars. */
  stars: Record<"1" | "2" | "3" | "4" | "5", number>;
  reviews: Review[];
}

/** What the review form needs to know about the signed-in customer. */
export interface MyReviewState {
  can_review: boolean;
  reason: "signed_out" | "not_found" | "not_bought" | null;
  rating?: number | null;
  body?: string | null;
  is_hidden?: boolean;
}

/** The answer to "do you deliver to this PIN code?" */
export interface PincodeAnswer {
  valid: boolean;
  serviceable: boolean;
  days_min?: number;
  days_max?: number;
  label?: string | null;
}

export interface HomeCollection {
  title: string;
  slug: string;
  products: ProductSummary[];
}

export type OrderStatus = "pending" | "confirmed" | "packed" | "shipped" | "delivered" | "cancelled";
export type PaymentMethod = "cod" | "online";
export type PaymentStatus = "unpaid" | "paid" | "failed" | "refunded";
export type AppRole = "admin" | "staff";
