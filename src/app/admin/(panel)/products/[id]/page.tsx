import { categoryOptions } from "@/lib/categories";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductForm } from "@/components/admin/product-form";
import { requireStaffPage } from "@/lib/admin";
import { SITE_URL } from "@/lib/env";
import { formatDateTime } from "@/lib/format";

export const metadata: Metadata = { title: "Edit product" };

export default async function EditProductPage({ params, searchParams }: PageProps<"/admin/products/[id]">) {
  const { supabase, role } = await requireStaffPage();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const productId = Number(id);
  if (!Number.isInteger(productId)) notFound();

  const [{ data: product }, { data: categories }, { data: brands }, { data: pendingRequest }, { data: mains }, { count: otherSizes }] = await Promise.all([
    supabase
      .from("products")
      .select("id, name, slug, category_id, size_label, description, highlights, specs, how_to_use, sku, barcode, mrp, price, stock, badge, is_featured, is_active, deleted_at, variant_of, brands(name), product_images(id, path, sort_order)")
      .eq("id", productId)
      .maybeSingle(),
    supabase.from("categories").select("id, name, parent_id").is("deleted_at", null).order("sort_order").order("name"),
    supabase.from("brands").select("name").order("name"),
    supabase.from("deletion_requests").select("requested_at").eq("entity_type", "product").eq("entity_id", productId).eq("status", "pending").maybeSingle(),
    supabase.from("products").select("id, name, size_label").is("variant_of", null).is("deleted_at", null).order("name").order("price"),
    supabase.from("products").select("id", { count: "exact", head: true }).eq("variant_of", productId).is("deleted_at", null),
  ]);
  if (!product) notFound();

  if (product.deleted_at) {
    return (
      <div className="max-w-2xl space-y-4">
        <h1 className="text-2xl font-bold">{product.name}</h1>
        <p role="status" className="rounded-md bg-warning-soft p-4 text-sm text-warning">
          This product is in the Recycle Bin (deleted {formatDateTime(product.deleted_at)}). Restore it from the Recycle Bin to edit it again.
        </p>
        {role === "admin" && (
          <Link href="/admin/recycle-bin" className="inline-flex h-10 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground">
            Open the Recycle Bin
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Edit product</h1>
        {product.is_active && (
          <a href={`${SITE_URL}/product/${product.slug}`} className="text-sm font-semibold text-primary hover:underline" target="_blank" rel="noopener">
            See it on the store
          </a>
        )}
      </div>
      {query.saved === "1" && (
        <p role="status" className="rounded-md bg-success-soft p-3 text-sm font-medium text-success">
          {product.is_active ? "Product added. It is live on the store." : "Product added. It is hidden from the store until you switch on “On sale”."}
        </p>
      )}
      {query.photos === "failed" && (
        <p role="alert" className="rounded-md bg-warning-soft p-3 text-sm font-medium text-warning">
          The product is saved, but a photo could not be uploaded. Add it again under Photos and save.
        </p>
      )}
      {query.error === "delete" && (
        <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm font-medium text-destructive">
          Could not delete the product. Try again.
        </p>
      )}
      <ProductForm
        key={`${product.id}-${product.product_images.length}-${pendingRequest ? "pending" : "open"}`}
        isAdmin={role === "admin"}
        pendingSince={pendingRequest ? formatDateTime(pendingRequest.requested_at) : null}
        categories={categoryOptions(categories ?? []).map(({ id, label }) => ({ id, name: label }))}
        brands={(brands ?? []).map((brand) => brand.name)}
        mainProducts={(mains ?? []).map((p) => ({ id: p.id, label: [p.name, p.size_label].filter(Boolean).join(", ") }))}
        otherSizes={otherSizes ?? 0}
        product={{
          id: product.id,
          variant_of: product.variant_of,
          name: product.name,
          category_id: product.category_id,
          brand: product.brands?.name ?? "",
          size_label: product.size_label ?? "",
          description: product.description ?? "",
          highlights: product.highlights ?? "",
          specs: product.specs ?? "",
          how_to_use: product.how_to_use ?? "",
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
