import { categoryOptions } from "@/lib/categories";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { inputClass, primaryButton, quietButton } from "@/components/admin/ui";
import { quickUpdateProduct } from "@/lib/actions/admin";
import { requireStaffPage } from "@/lib/admin";
import { discountPercent, formatPrice, imageUrl } from "@/lib/format";

export const metadata: Metadata = { title: "Products" };

export default async function AdminProducts({ searchParams }: PageProps<"/admin/products">) {
  const { supabase } = await requireStaffPage();
  const query = await searchParams;
  const q = (Array.isArray(query.q) ? query.q[0] : query.q)?.trim().slice(0, 80) ?? "";
  const categoryId = Number(Array.isArray(query.category) ? query.category[0] : query.category) || null;

  let request = supabase
    .from("products")
    .select("id, name, slug, size_label, mrp, price, stock, is_active, categories(name), brands(name), product_images(path, sort_order)")
    .is("deleted_at", null) // binned products live in the Recycle Bin
    .order("is_active", { ascending: false })
    .order("category_id")
    .order("name")
    .limit(200);
  if (q) request = request.ilike("name", `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
  if (categoryId) request = request.eq("category_id", categoryId);

  const [{ data: products, error }, { data: categories }] = await Promise.all([
    request,
    supabase.from("categories").select("id, name, parent_id").is("deleted_at", null).order("sort_order").order("name"),
  ]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Products</h1>
        <Link href="/admin/products/new" className={primaryButton}>
          Add a product
        </Link>
      </div>

      <form className="flex flex-wrap items-end gap-3 panel p-4" role="search">
        <div className="min-w-48 flex-1">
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
            {categoryOptions(categories ?? []).map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className={quietButton}>
          Search
        </button>
      </form>

      {error ? (
        <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm font-medium text-destructive">
          Could not load products. Reload the page to try again.
        </p>
      ) : (products ?? []).length === 0 ? (
        <div className="panel px-6 py-12 text-center">
          <p className="font-heading text-xl font-semibold">{q || categoryId ? "No products match" : "No products yet"}</p>
          <p className="mt-2 text-sm text-muted-foreground">{q || categoryId ? "Try another search." : "Add your first product and it goes live on the store straight away."}</p>
        </div>
      ) : (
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
                return (
                  <tr key={product.id} className={product.is_active ? undefined : "bg-secondary/60"}>
                    <td data-label="Product" className="p-3">
                      <Link href={`/admin/products/${product.id}`} className="flex items-center gap-3 font-semibold hover:text-primary hover:underline">
                        <Image src={imageUrl(image?.path)} alt="" width={40} height={40} className="size-10 shrink-0 rounded bg-secondary object-contain" />
                        <span>
                          {product.name}
                          <span className="block text-xs font-normal text-muted-foreground">{[product.size_label, product.brands?.name].filter(Boolean).join(", ")}</span>
                        </span>
                      </Link>
                    </td>
                    <td data-label="Category" className="p-3">{product.categories?.name}</td>
                    <td data-label="Price" className="tabular p-3">
                      {formatPrice(Number(product.price))}
                      {off > 0 && <span className="block text-xs text-success">{off}% off MRP {formatPrice(Number(product.mrp))}</span>}
                    </td>
                    <td data-label="Stock" className="p-3">
                      <form action={quickUpdateProduct} className="flex items-center gap-2">
                        <input type="hidden" name="id" value={product.id} />
                        <label className="sr-only" htmlFor={`stock-${product.id}`}>
                          Stock of {product.name}
                        </label>
                        <input id={`stock-${product.id}`} name="stock" type="number" min={0} max={100000} defaultValue={product.stock} className={`${inputClass} tabular h-9 w-20 ${product.stock === 0 ? "border-destructive" : ""}`} />
                        <button type="submit" className="text-xs font-semibold text-primary hover:underline">
                          Save
                        </button>
                      </form>
                    </td>
                    <td data-label="On sale" className="p-3">
                      <form action={quickUpdateProduct}>
                        <input type="hidden" name="id" value={product.id} />
                        <input type="hidden" name="is_active" value={product.is_active ? "false" : "true"} />
                        <button type="submit" className={`rounded-full px-3 py-1 text-xs font-semibold ${product.is_active ? "bg-success-soft text-success" : "bg-secondary text-muted-foreground"}`} aria-label={`${product.name}: ${product.is_active ? "on sale, switch off" : "hidden, put on sale"}`}>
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
      )}
    </div>
  );
}
