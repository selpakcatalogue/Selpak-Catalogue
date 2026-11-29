import Link from "next/link";
import { requireStaffPage } from "@/lib/admin";
import { getSettings } from "@/lib/catalog";
import { daysAgoIso, formatDateTime, formatPrice } from "@/lib/format";
import { ORDER_STATUS_LABEL, statusTone } from "@/lib/orders";

export default async function AdminDashboard({ searchParams }: PageProps<"/admin/dashboard">) {
  const { supabase } = await requireStaffPage();
  const query = await searchParams;

  const since = daysAgoIso(30);
  // The owner sets this in Store settings.
  const LOW_STOCK = (await getSettings()).low_stock_threshold;
  const [open, recentSales, products, lowStock, latest] = await Promise.all([
    supabase.from("orders").select("id", { count: "exact", head: true }).in("status", ["pending", "confirmed", "packed"]),
    supabase.from("orders").select("total").neq("status", "cancelled").gte("created_at", since),
    supabase.from("products").select("id", { count: "exact", head: true }).eq("is_active", true),
    supabase.from("products").select("id, name, size_label, stock").eq("is_active", true).lte("stock", LOW_STOCK).order("stock").limit(8),
    // Orders in the bin (Deleted orders) are left out of the dashboard.
    supabase.from("orders").select("id, order_number, status, total, ship_name, created_at").is("deleted_at", null).order("created_at", { ascending: false }).limit(6),
  ]);

  const sales = (recentSales.data ?? []).reduce((sum, order) => sum + Number(order.total), 0);
  const stats = [
    { label: "Orders to handle", value: String(open.count ?? 0), href: "/admin/orders?status=open" },
    { label: "Sales, last 30 days", value: formatPrice(sales), href: "/admin/orders" },
    { label: "Orders, last 30 days", value: String(recentSales.data?.length ?? 0), href: "/admin/orders" },
    { label: "Products on sale", value: String(products.count ?? 0), href: "/admin/products" },
  ];

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">Dashboard</h1>
      {query["admin-only"] === "1" && (
        <p role="status" className="rounded-md bg-warning-soft p-3 text-sm font-medium text-warning">
          That page is for admins only. Ask an admin if you need something changed there.
        </p>
      )}

      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <li key={stat.label}>
            <Link href={stat.href} className="block panel p-5 hover:bg-accent">
              <p className="text-sm text-muted-foreground">{stat.label}</p>
              <p className="tabular mt-1 font-heading text-3xl font-bold">{stat.value}</p>
            </Link>
          </li>
        ))}
      </ul>

      <div className="grid gap-6 xl:grid-cols-2">
        <section className="panel p-5" aria-labelledby="latest-orders">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 id="latest-orders" className="text-lg font-bold">
              Latest orders
            </h2>
            <Link href="/admin/orders" className="text-sm font-semibold text-primary hover:underline">
              All orders
            </Link>
          </div>
          {(latest.data ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">No orders yet. They will appear here as customers buy.</p>
          ) : (
            <ul className="divide-y">
              {(latest.data ?? []).map((order) => (
                <li key={order.id}>
                  <Link href={`/admin/orders/${order.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3 hover:bg-secondary">
                    <span>
                      <span className="tabular block text-sm font-semibold">{order.order_number}</span>
                      <span className="text-xs text-muted-foreground">
                        {order.ship_name}, {formatDateTime(order.created_at)}
                      </span>
                    </span>
                    <span className="flex items-center gap-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusTone(order.status)}`}>{ORDER_STATUS_LABEL[order.status]}</span>
                      <span className="tabular text-sm font-bold">{formatPrice(Number(order.total))}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel p-5" aria-labelledby="low-stock">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h2 id="low-stock" className="text-lg font-bold">
              Running low ({LOW_STOCK} or fewer)
            </h2>
            <Link href="/admin/inventory" className="shrink-0 text-sm font-semibold text-primary hover:underline">
              Inventory
            </Link>
          </div>
          {(lowStock.data ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">Every product has enough stock.</p>
          ) : (
            <ul className="divide-y">
              {(lowStock.data ?? []).map((product) => (
                <li key={product.id}>
                  <Link href={`/admin/products/${product.id}`} className="flex items-center justify-between gap-3 py-3 text-sm hover:bg-secondary">
                    <span>
                      {product.name}
                      {product.size_label ? `, ${product.size_label}` : ""}
                    </span>
                    <span className={`tabular font-bold ${product.stock === 0 ? "text-destructive" : "text-warning"}`}>
                      {product.stock === 0 ? "Out of stock" : `${product.stock} left`}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
