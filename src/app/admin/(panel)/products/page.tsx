import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BULK_FORM_ID, BulkProducts } from "@/components/admin/bulk-products";
import { inputClass, primaryButton, quietButton } from "@/components/admin/ui";
import { quickUpdateProduct } from "@/lib/actions/admin";
import { requireStaffPage } from "@/lib/admin";
import { getSettings } from "@/lib/catalog";
import { categoryOptions, withSubcategories } from "@/lib/categories";
import { discountPercent, formatPrice, imageUrl } from "@/lib/format";

export const metadata: Metadata = { title: "Products" };

const PAGE_SIZE = 25;

const STATUSES = [
  { value: "", label: "All products" },
  { value: "on", label: "On sale" },
  { value: "hidden", label: "Hidden" },
  { value: "low", label: "Running low" },
  { value: "out", label: "Out of stock" },
] as const;

const SORTS = [
  { value: "", label: "Category and name" },
  { value: "name", label: "Name, A to Z" },
  { value: "stock", label: "Stock, lowest first" },
  { value: "price-asc", label: "Price, low to high" },
  { value: "price-desc", label: "Price, high to low" },
  { value: "newest", label: "Newest first" },
] as const;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

/** Every product (each size is its own row), with filters, pages and changes to many at once. */
export default async function AdminProducts({ searchParams }: PageProps<"/admin/products">) {
  const { supabase, role } = await requireStaffPage();
  const query = await searchParams;
  const q = first(query.q).trim().slice(0, 80);
  const categoryId = Number(first(query.category)) || null;
  const status = STATUSES.find((s) => s.value === first(query.status))?.value ?? "";
  const sort = SORTS.find((s) => s.value === first(query.sort))?.value ?? "";
  const page = Math.max(1, Math.floor(Number(first(query.page)) || 1));

  const [{ data: categories }, settings] = await Promise.all([
    supabase.from("categories").select("id, name, parent_id").is("deleted_at", null).order("sort_order").order("name"),
    getSettings(),
  ]);
  const options = categoryOptions(categories ?? []);
  const low = settings.low_stock_threshold;

  let request = supabase
    .from("products")
    .select("id, name, slug, size_label, mrp, price, stock, is_active, variant_of, categories(name), brands(name), product_images(path, sort_order)", { count: "exact" })
    .is("deleted_at", null); // binned products live in the Recycle Bin
  if (q) request = request.ilike("name", `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
  // A main category also lists its subcategories' products.
  if (categoryId) request = request.in("category_id", withSubcategories(categories ?? [], categoryId));
  if (status === "on") request = request.eq("is_active", true);
  if (status === "hidden") request = request.eq("is_active", false);
  if (status === "low") request = request.gt("stock", 0).lte("stock", low);
  if (status === "out") request = request.eq("stock", 0);
  switch (sort) {
    case "name":
      request = request.order("name").order("size_label");
      break;
    case "stock":
      request = request.order("stock").order("name");
      break;
    case "price-asc":
      request = request.order("price");
      break;
    case "price-desc":
      request = request.order("price", { ascending: false });
      break;
    case "newest":
      request = request.order("created_at", { ascending: false });
      break;
    default:
      request = request.order("is_active", { ascending: false }).order("category_id").order("name").order("price");
  }
  const from = (page - 1) * PAGE_SIZE;
  const { data: products, count, error } = await request.order("id").range(from, from + PAGE_SIZE - 1);
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (categoryId) params.set("category", String(categoryId));
    if (status) params.set("status", status);
    if (sort) params.set("sort", sort);
    if (target > 1) params.set("page", String(target));
    const text = params.toString();
    return text ? `/admin/products?${text}` : "/admin/products";
  };
  const filtered = Boolean(q || categoryId || status);
  // A page past the end (for example after hiding products under a filter): go back to the first one.
  if (error?.code === "PGRST103" && page > 1) redirect(pageHref(1));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Products</h1>
        <Link href="/admin/products/new" className={primaryButton}>
          Add a product
        </Link>
      </div>

      <form className="grid gap-3 panel p-4 sm:grid-cols-2 lg:grid-cols-[1fr_auto_auto_auto_auto] lg:items-end" role="search" aria-label="Find products">
        <div>
          <label htmlFor="product-search" className="mb-1 block text-sm font-semibold">
            Search by name
          </label>
          <input id="product-search" name="q" type="search" defaultValue={q} className={inputClass} />
        </div>
        <div>
          <label htmlFor="product-category" className="mb-1 block text-sm font-semibold">
            Category
          </label>
          <select id="product-category" name="category" defaultValue={categoryId ?? ""} className={inputClass}>
            <option value="">All categories</option>
            {options.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="product-status" className="mb-1 block text-sm font-semibold">
            Show
          </label>
          <select id="product-status" name="status" defaultValue={status} className={inputClass}>
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.value === "low" ? `${s.label} (${low} or fewer)` : s.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="product-sort" className="mb-1 block text-sm font-semibold">
            Sort by
          </label>
          <select id="product-sort" name="sort" defaultValue={sort} className={inputClass}>
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <button type="submit" className={quietButton}>
            Show
          </button>
          {filtered && (
            <Link href="/admin/products" className="inline-flex h-10 items-center px-2 text-sm font-semibold text-primary hover:underline">
              Clear
            </Link>
          )}
        </div>
      </form>

      {/* Always here, so its result stays on screen even when the change empties the list. */}
      {!error && <BulkProducts categories={options} isAdmin={role === "admin"} />}

      {error ? (
        <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm font-medium text-destructive">
          Could not load products. Reload the page to try again.
        </p>
      ) : (products ?? []).length === 0 ? (
        <div className="panel px-6 py-12 text-center">
          <p className="font-heading text-xl font-semibold">{filtered ? "No products match" : "No products yet"}</p>
          <p className="mt-2 text-sm text-muted-foreground">{filtered ? "Try another search or filter." : "Add your first product and it goes live on the store straight away."}</p>
        </div>
      ) : (
        <>
          <p className="text-sm text-muted-foreground" role="status">
            Showing {from + 1}–{from + (products ?? []).length} of {total} {total === 1 ? "product" : "products"}
          </p>

          <div className="overflow-x-auto panel">
            <table className="stack-table w-full text-sm md:min-w-[44rem]">
              <caption className="sr-only">Products</caption>
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th scope="col" className="p-3 font-medium">Product</th>
                  <th scope="col" className="p-3 font-medium">Category</th>
                  <th scope="col" className="p-3 font-medium">Price</th>
                  <th scope="col" className="p-3 font-medium">Stock</th>
                  <th scope="col" className="p-3 font-medium">On sale</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {(products ?? []).map((product) => {
                  const image = [...product.product_images].sort((a, b) => a.sort_order - b.sort_order)[0];
                  const off = discountPercent(Number(product.mrp), Number(product.price));
                  const title = [product.name, product.size_label].filter(Boolean).join(", ");
                  const stockTone = product.stock === 0 ? "border-destructive" : product.stock <= low ? "border-warning" : "";
                  return (
                    <tr key={product.id} className={product.is_active ? undefined : "bg-secondary/60"}>
                      <td data-label="Product" className="p-3">
                        <div className="flex items-center gap-3">
                          <input type="checkbox" form={BULK_FORM_ID} name="ids" value={product.id} aria-label={`Tick ${title}`} className="size-4 shrink-0 accent-primary" />
                          <Link href={`/admin/products/${product.id}`} className="flex min-w-0 items-center gap-3 font-semibold hover:text-primary hover:underline">
                            <Image src={imageUrl(image?.path)} alt="" width={40} height={40} className="size-10 shrink-0 rounded bg-secondary object-contain" />
                            <span className="min-w-0">
                              {product.name}
                              <span className="block text-xs font-normal text-muted-foreground">
                                {[product.size_label, product.brands?.name, product.variant_of ? "other size" : null].filter(Boolean).join(", ")}
                              </span>
                            </span>
                          </Link>
                        </div>
                      </td>
                      <td data-label="Category" className="p-3">{product.categories?.name}</td>
                      <td data-label="Price" className="tabular p-3">
                        {formatPrice(Number(product.price))}
                        {off > 0 && <span className="block text-xs text-success">{off}% off MRP {formatPrice(Number(product.mrp))}</span>}
                      </td>
                      <td data-label="Stock" className="p-3">
                        <form action={quickUpdateProduct} className="flex items-center justify-end gap-2 md:justify-start">
                          <input type="hidden" name="id" value={product.id} />
                          <label className="sr-only" htmlFor={`stock-${product.id}`}>
                            Stock of {title}
                          </label>
                          <input id={`stock-${product.id}`} name="stock" type="number" min={0} max={100000} defaultValue={product.stock} className={`${inputClass} tabular h-9 w-20 ${stockTone}`} />
                          <button type="submit" className="text-xs font-semibold text-primary hover:underline">
                            Save<span className="sr-only"> stock of {title}</span>
                          </button>
                        </form>
                      </td>
                      <td data-label="On sale" className="p-3">
                        <form action={quickUpdateProduct}>
                          <input type="hidden" name="id" value={product.id} />
                          <input type="hidden" name="is_active" value={product.is_active ? "false" : "true"} />
                          <button type="submit" className={`rounded-full px-3 py-1 text-xs font-semibold ${product.is_active ? "bg-success-soft text-success" : "bg-secondary text-muted-foreground"}`} aria-label={`${title}: ${product.is_active ? "on sale, switch off" : "hidden, put on sale"}`}>
                            {product.is_active ? "On sale" : "Hidden"}
                          </button>
                        </form>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {pages > 1 && (
            <nav aria-label="Pages of products" className="flex flex-wrap items-center justify-between gap-3">
              {page > 1 ? (
                <Link href={pageHref(page - 1)} className={quietButton}>
                  Previous
                </Link>
              ) : (
                <span />
              )}
              <span className="text-sm text-muted-foreground">
                Page {Math.min(page, pages)} of {pages}
              </span>
              {page < pages ? (
                <Link href={pageHref(page + 1)} className={quietButton}>
                  Next
                </Link>
              ) : (
                <span />
              )}
            </nav>
          )}
        </>
      )}
    </div>
  );
}
