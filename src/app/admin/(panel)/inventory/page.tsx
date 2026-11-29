import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { AddStock } from "@/components/admin/add-stock";
import { requireStaffPage } from "@/lib/admin";
import { getSettings } from "@/lib/catalog";
import { imageUrl } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Inventory" };

const LIMIT = 100;

const VIEWS = [
  { value: "", label: "Needs stock" },
  { value: "out", label: "Out of stock" },
  { value: "all", label: "All products" },
] as const;

/** Stock at a glance: what is sold out or running low, with a quick way to add what has arrived. */
export default async function Inventory({ searchParams }: PageProps<"/admin/inventory">) {
  const { supabase, role } = await requireStaffPage();
  const query = await searchParams;
  const view = VIEWS.find((v) => v.value === (Array.isArray(query.view) ? query.view[0] : query.view))?.value ?? "";
  const low = (await getSettings()).low_stock_threshold;

  const base = () => supabase.from("products").select("id", { count: "exact", head: true }).is("deleted_at", null);
  let list = supabase
    .from("products")
    .select("id, name, size_label, stock, is_active, categories(name), product_images(path, sort_order)", { count: "exact" })
    .is("deleted_at", null);
  if (view === "") list = list.lte("stock", low);
  if (view === "out") list = list.eq("stock", 0);

  const [{ data: products, count, error }, { count: outCount }, { count: lowCount }, { count: allCount }] = await Promise.all([
    list.order("stock").order("is_active", { ascending: false }).order("name").order("id").limit(LIMIT),
    base().eq("stock", 0),
    base().lte("stock", low),
    base(),
  ]);
  const counts: Record<string, number> = { "": lowCount ?? 0, out: outCount ?? 0, all: allCount ?? 0 };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Inventory</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          A product with {low} or fewer left counts as running low.{" "}
          {role === "admin" ? (
            <Link href="/admin/settings" className="font-semibold text-primary hover:underline">
              Change this in Store settings
            </Link>
          ) : (
            "An admin can change this in Store settings."
          )}
        </p>
      </div>

      <nav aria-label="Inventory views" className="flex flex-wrap gap-2">
        {VIEWS.map((v) => (
          <Link
            key={v.value}
            href={v.value ? `/admin/inventory?view=${v.value}` : "/admin/inventory"}
            aria-current={view === v.value ? "page" : undefined}
            className={cn(
              "inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-semibold hover:no-underline",
              view === v.value ? "border-primary bg-primary text-primary-foreground" : "bg-card text-ink hover:border-primary",
            )}
          >
            {v.label}
            <span className={cn("tabular rounded-full px-2 text-xs", view === v.value ? "bg-white/20" : "bg-secondary")}>{counts[v.value]}</span>
          </Link>
        ))}
      </nav>

      {error ? (
        <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm font-medium text-destructive">
          Could not load the stock. Reload the page to try again.
        </p>
      ) : (products ?? []).length === 0 ? (
        <div className="panel px-6 py-12 text-center">
          <p className="font-heading text-xl font-semibold">{view === "all" ? "No products yet" : "Nothing needs stock"}</p>
          <p className="mt-2 text-sm text-muted-foreground">{view === "all" ? "Products you add appear here." : "Every product has more than the running-low number."}</p>
        </div>
      ) : (
        <>
          {(count ?? 0) > LIMIT && (
            <p className="text-sm text-muted-foreground">
              Showing the {LIMIT} with the least stock out of {count}. Use Products to search for others.
            </p>
          )}
          <div className="overflow-x-auto panel">
            <table className="stack-table w-full text-sm md:min-w-[40rem]">
              <caption className="sr-only">Stock, lowest first</caption>
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th scope="col" className="p-3 font-medium">Product</th>
                  <th scope="col" className="p-3 font-medium">Category</th>
                  <th scope="col" className="p-3 font-medium">In stock</th>
                  <th scope="col" className="p-3 font-medium">Stock arrived</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {(products ?? []).map((product) => {
                  const image = [...product.product_images].sort((a, b) => a.sort_order - b.sort_order)[0];
                  const title = [product.name, product.size_label].filter(Boolean).join(", ");
                  return (
                    <tr key={product.id} className={product.is_active ? undefined : "bg-secondary/60"}>
                      <td data-label="Product" className="p-3">
                        <Link href={`/admin/products/${product.id}`} className="flex min-w-0 items-center gap-3 font-semibold hover:text-primary hover:underline">
                          <Image src={imageUrl(image?.path)} alt="" width={40} height={40} className="size-10 shrink-0 rounded bg-secondary object-contain" />
                          <span className="min-w-0">
                            {product.name}
                            <span className="block text-xs font-normal text-muted-foreground">
                              {[product.size_label, product.is_active ? null : "hidden from the store"].filter(Boolean).join(", ")}
                            </span>
                          </span>
                        </Link>
                      </td>
                      <td data-label="Category" className="p-3">{product.categories?.name}</td>
                      <td data-label="In stock" className="p-3">
                        <span className={cn("tabular font-bold", product.stock === 0 ? "text-destructive" : product.stock <= low ? "text-warning" : "text-ink")}>
                          {product.stock === 0 ? "Out of stock" : `${product.stock} left`}
                        </span>
                      </td>
                      <td data-label="Stock arrived" className="p-3">
                        <AddStock id={product.id} title={title} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
