import type { Metadata } from "next";
import Image from "next/image";
import { CategoryForm } from "@/components/admin/category-form";
import { requireStaffPage } from "@/lib/admin";
import { formatDateTime, imageUrl } from "@/lib/format";

export const metadata: Metadata = { title: "Categories" };

export default async function AdminCategories() {
  const { supabase, role } = await requireStaffPage();
  const [{ data: categories }, { data: pending }] = await Promise.all([
    supabase
      .from("categories")
      .select("id, name, slug, description, image_path, sort_order, is_active, products(count)")
      .is("deleted_at", null) // binned categories live in the Recycle Bin
      .is("products.deleted_at", null)
      .order("sort_order")
      .order("name"),
    supabase.from("deletion_requests").select("entity_id, requested_at").eq("entity_type", "category").eq("status", "pending"),
  ]);
  const pendingFor = new Map((pending ?? []).map((r) => [r.entity_id, formatDateTime(r.requested_at)]));

  const nextPosition = Math.max(0, ...(categories ?? []).map((c) => c.sort_order)) + 1;

  return (
    <div className="max-w-4xl space-y-6">
      <h1 className="text-2xl font-bold">Categories</h1>

      <section className="panel p-5" aria-labelledby="new-category">
        <h2 id="new-category" className="mb-4 text-lg font-bold">
          Add a category
        </h2>
        <CategoryForm key={`new-${categories?.length ?? 0}`} category={{ name: "", description: "", sort_order: nextPosition, is_active: true }} />
      </section>

      <section aria-labelledby="all-categories">
        <h2 id="all-categories" className="mb-3 text-lg font-bold">
          Your categories
        </h2>
        {(categories ?? []).length === 0 ? (
          <p className="panel p-5 text-sm text-muted-foreground">No categories yet. Add the first one above.</p>
        ) : (
          <ul className="space-y-3">
            {(categories ?? []).map((category) => {
              const count = category.products[0]?.count ?? 0;
              return (
                <li key={category.id} className="panel p-5">
                  <details>
                    <summary className="flex cursor-pointer flex-wrap items-center gap-4">
                      <Image src={imageUrl(category.image_path)} alt="" width={48} height={48} className="size-12 rounded bg-secondary object-contain" />
                      <span className="flex-1">
                        <span className="block font-semibold">{category.name}</span>
                        <span className="text-sm text-muted-foreground">
                          {count} {count === 1 ? "product" : "products"}
                          {pendingFor.has(category.id) ? ", deletion requested" : category.is_active ? "" : ", hidden from the store"}
                        </span>
                      </span>
                      <span className="text-sm font-semibold text-primary">Edit</span>
                    </summary>
                    <div className="mt-5 border-t pt-5">
                      <CategoryForm isAdmin={role === "admin"} pendingSince={pendingFor.get(category.id) ?? null} category={{ id: category.id, name: category.name, description: category.description ?? "", sort_order: category.sort_order, is_active: category.is_active }} />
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
