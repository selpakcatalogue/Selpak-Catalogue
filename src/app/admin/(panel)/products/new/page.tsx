import { categoryOptions } from "@/lib/categories";
import type { Metadata } from "next";
import Link from "next/link";
import { ProductForm } from "@/components/admin/product-form";
import { requireStaffPage } from "@/lib/admin";

export const metadata: Metadata = { title: "Add a product" };

export default async function NewProductPage() {
  const { supabase } = await requireStaffPage();
  const [{ data: categories }, { data: brands }, { data: mains }] = await Promise.all([
    supabase.from("categories").select("id, name, parent_id").is("deleted_at", null).order("sort_order").order("name"),
    supabase.from("brands").select("name").order("name"),
    supabase.from("products").select("id, name, size_label").is("variant_of", null).is("deleted_at", null).order("name").order("price"),
  ]);

  if ((categories ?? []).length === 0) {
    return (
      <div className="panel px-6 py-12 text-center">
        <h1 className="text-2xl font-bold">Add a category first</h1>
        <p className="mt-2 text-sm text-muted-foreground">Every product belongs to a category, and there are none yet.</p>
        <Link href="/admin/categories" className="mt-5 inline-flex h-10 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">
          Go to categories
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-5">
      <h1 className="text-2xl font-bold">Add a product</h1>
      <ProductForm
        categories={categoryOptions(categories ?? []).map(({ id, label }) => ({ id, name: label }))}
        brands={(brands ?? []).map((brand) => brand.name)}
        mainProducts={(mains ?? []).map((p) => ({ id: p.id, label: [p.name, p.size_label].filter(Boolean).join(", ") }))}
        product={{ variant_of: null, name: "", category_id: null, brand: "", size_label: "", description: "", highlights: "", specs: "", how_to_use: "", sku: "", barcode: "", mrp: null, price: null, stock: 0, badge: "", is_featured: false, is_active: true, images: [] }}
      />
    </div>
  );
}
