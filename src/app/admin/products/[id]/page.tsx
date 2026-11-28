import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductForm } from "@/components/admin/product-form";
import { requireStaffPage } from "@/lib/admin";

export const metadata: Metadata = { title: "Edit product" };

export default async function EditProductPage({ params, searchParams }: PageProps<"/admin/products/[id]">) {
  const { supabase } = await requireStaffPage();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const productId = Number(id);
  if (!Number.isInteger(productId)) notFound();

  const [{ data: product }, { data: categories }, { data: brands }] = await Promise.all([
    supabase
      .from("products")
      .select("id, name, slug, category_id, size_label, description, sku, barcode, mrp, price, stock, badge, is_featured, is_active, brands(name), product_images(id, path, sort_order)")
      .eq("id", productId)
      .maybeSingle(),
    supabase.from("categories").select("id, name").order("sort_order").order("name"),
    supabase.from("brands").select("name").order("name"),
  ]);
  if (!product) notFound();

  return (
    <div className="max-w-4xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Edit product</h1>
        {product.is_active && (
          <Link href={`/product/${product.slug}`} className="text-sm font-semibold text-primary hover:underline" target="_blank">
            See it on the store
          </Link>
        )}
      </div>
      {query.saved === "1" && (
        <p role="status" className="rounded-md bg-success-soft p-3 text-sm font-medium text-success">
          Product added. It is live on the store.
        </p>
      )}
      {query.error === "delete" && (
        <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm font-medium text-destructive">
          Could not delete the product. Try again.
        </p>
      )}
      <ProductForm
        key={`${product.id}-${product.product_images.length}`}
        categories={categories ?? []}
        brands={(brands ?? []).map((brand) => brand.name)}
        product={{
          id: product.id,
          name: product.name,
          category_id: product.category_id,
          brand: product.brands?.name ?? "",
          size_label: product.size_label ?? "",
          description: product.description ?? "",
          sku: product.sku ?? "",
          barcode: product.barcode ?? "",
          mrp: Number(product.mrp),
          price: Number(product.price),
          stock: product.stock,
          badge: product.badge ?? "",
          is_featured: product.is_featured,
          is_active: product.is_active,
          images: [...product.product_images].sort((a, b) => a.sort_order - b.sort_order).map(({ id: imageId, path }) => ({ id: imageId, path })),
        }}
      />
    </div>
  );
}
