import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PurgeItem } from "@/components/admin/deletion";
import { restoreFromBin } from "@/lib/actions/admin";
import { requireStaffPage } from "@/lib/admin";
import { formatDateTime, imageUrl } from "@/lib/format";

export const metadata: Metadata = { title: "Recycle bin" };

/** Admin: deleted products and categories. Restore brings them back hidden; deleting for good needs the password. */
export default async function RecycleBin() {
  const { supabase } = await requireStaffPage(true);
  const [{ data: products }, { data: categories }, { count: orders }, { data: people }] = await Promise.all([
    supabase
      .from("products")
      .select("id, name, size_label, deleted_at, deleted_by, product_images(path, sort_order)")
      .not("deleted_at", "is", null)
      .order("deleted_at", { ascending: false }),
    supabase.from("categories").select("id, name, image_path, deleted_at, deleted_by").not("deleted_at", "is", null).order("deleted_at", { ascending: false }),
    supabase.from("orders").select("id", { count: "exact", head: true }).not("deleted_at", "is", null),
    supabase.from("profiles").select("id, email, full_name"),
  ]);
  const who = new Map((people ?? []).map((p) => [p.id, p.full_name || p.email || "someone"]));

  const rows = [
    ...(products ?? []).map((p) => ({
      entity: "product" as const,
      id: p.id,
      label: [p.name, p.size_label].filter(Boolean).join(", "),
      image: [...p.product_images].sort((a, b) => a.sort_order - b.sort_order)[0]?.path ?? null,
      deletedAt: p.deleted_at!,
      deletedBy: p.deleted_by,
    })),
    ...(categories ?? []).map((c) => ({ entity: "category" as const, id: c.id, label: c.name, image: c.image_path, deletedAt: c.deleted_at!, deletedBy: c.deleted_by })),
  ].sort((a, b) => b.deletedAt.localeCompare(a.deletedAt));

  return (
    <div className="max-w-4xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Recycle bin</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Deleted products and categories wait here. Restore brings them back hidden, so you can check them before switching them on. Deleting for good needs your password.
        </p>
        <p className="mt-2 text-sm">
          <Link href="/admin/orders/deleted" className="font-semibold text-primary hover:underline">
            Deleted orders ({orders ?? 0})
          </Link>
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="panel px-6 py-12 text-center">
          <p className="font-heading text-xl font-semibold">The Recycle Bin is empty</p>
          <p className="mt-2 text-sm text-muted-foreground">Products and categories you delete appear here.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={`${row.entity}-${row.id}`} className="panel flex flex-wrap items-center gap-x-5 gap-y-3 p-4">
              <Image src={imageUrl(row.image)} alt="" width={48} height={48} className="size-12 shrink-0 rounded bg-secondary object-contain" />
              <div className="min-w-48 flex-1">
                <p className="font-semibold text-ink">
                  <span className="mr-2 rounded-full bg-secondary px-2 py-0.5 text-xs font-semibold capitalize text-blue-700">{row.entity}</span>
                  {row.label}
                </p>
                <p className="text-xs text-muted-foreground">
                  Deleted {formatDateTime(row.deletedAt)}
                  {row.deletedBy ? ` by ${who.get(row.deletedBy) ?? "someone"}` : ""}
                </p>
              </div>
              <form action={restoreFromBin}>
                <input type="hidden" name="entity" value={row.entity} />
                <input type="hidden" name="id" value={row.id} />
                <button type="submit" className="h-9 rounded-full border border-input bg-card px-4 text-sm font-semibold hover:bg-secondary">
                  Restore<span className="sr-only">: {row.label}</span>
                </button>
              </form>
              <PurgeItem entity={row.entity} id={row.id} label={row.label} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
