import type { Metadata } from "next";
import { CollectionForm } from "@/components/admin/collection-form";
import { requireStaffPage } from "@/lib/admin";

export const metadata: Metadata = { title: "Home page shelves" };

export default async function AdminCollections() {
  const { supabase } = await requireStaffPage();
  const [{ data: collections }, { data: products }] = await Promise.all([
    supabase.from("collections").select("id, title, sort_order, show_on_home, is_active, collection_products(product_id, sort_order)").order("sort_order").order("id"),
    supabase.from("products").select("id, name, size_label").eq("is_active", true).order("name").limit(500),
  ]);

  const options = (products ?? []).map((product) => ({ id: product.id, label: product.size_label ? `${product.name}, ${product.size_label}` : product.name }));
  const nextPosition = Math.max(0, ...(collections ?? []).map((c) => c.sort_order)) + 1;

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Home page shelves</h1>
        <p className="mt-1 text-sm text-muted-foreground">Each shelf is a row of products on the home page, like Popular right now. You choose the title and the products.</p>
      </div>

      <section className="rounded-lg bg-background p-5" aria-labelledby="new-shelf">
        <h2 id="new-shelf" className="mb-4 text-lg font-bold">
          Add a shelf
        </h2>
        <CollectionForm key={`new-${collections?.length ?? 0}`} products={options} collection={{ title: "", sort_order: nextPosition, show_on_home: true, is_active: true, productIds: [] }} />
      </section>

      <section aria-labelledby="all-shelves">
        <h2 id="all-shelves" className="mb-3 text-lg font-bold">
          Your shelves
        </h2>
        {(collections ?? []).length === 0 ? (
          <p className="rounded-lg bg-background p-5 text-sm text-muted-foreground">No shelves yet. Add one above and it appears on the home page.</p>
        ) : (
          <ul className="space-y-3">
            {(collections ?? []).map((collection) => {
              const ids = [...collection.collection_products].sort((a, b) => a.sort_order - b.sort_order).map((cp) => cp.product_id);
              const visible = collection.is_active && collection.show_on_home;
              return (
                <li key={collection.id} className="rounded-lg bg-background p-5">
                  <details>
                    <summary className="flex cursor-pointer flex-wrap items-center gap-4">
                      <span className="flex-1">
                        <span className="block font-semibold">{collection.title}</span>
                        <span className="text-sm text-muted-foreground">
                          {ids.length} {ids.length === 1 ? "product" : "products"}, {visible ? "showing on the home page" : "not showing"}
                        </span>
                      </span>
                      <span className="text-sm font-semibold text-primary">Edit</span>
                    </summary>
                    <div className="mt-5 border-t pt-5">
                      <CollectionForm products={options} collection={{ id: collection.id, title: collection.title, sort_order: collection.sort_order, show_on_home: collection.show_on_home, is_active: collection.is_active, productIds: ids }} />
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
