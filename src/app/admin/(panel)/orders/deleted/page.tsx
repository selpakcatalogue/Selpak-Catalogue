import type { Metadata } from "next";
import Link from "next/link";
import { PurgeForm } from "@/components/admin/bin-forms";
import { restoreOrder } from "@/lib/actions/admin";
import { requireStaffPage } from "@/lib/admin";
import { formatDateTime, formatNumber, formatPrice } from "@/lib/format";

export const metadata: Metadata = { title: "Deleted orders" };

/**
 * The bin. Deleted orders wait here: they can be put back, or removed for good after the
 * admin types their password. Admins only.
 */
export default async function DeletedOrders({ searchParams }: PageProps<"/admin/orders/deleted">) {
  const { supabase } = await requireStaffPage(true);
  const query = await searchParams;
  const { data: orders, error } = await supabase
    .from("orders")
    .select("id, order_number, total, ship_name, ship_city, created_at, deleted_at")
    .not("deleted_at", "is", null)
    .order("deleted_at", { ascending: false })
    .limit(200);

  const count = orders?.length ?? 0;

  return (
    <div className="space-y-5">
      <div>
        <Link href="/admin/orders" className="text-sm font-semibold text-primary hover:underline">
          All orders
        </Link>
        <h1 className="mt-1 text-2xl font-bold">Deleted orders</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
          Orders you delete are kept here. Put one back if it was a mistake. Deleting for good needs your password and cannot be undone.
        </p>
      </div>

      {query.moved === "1" && (
        <p role="status" className="rounded-md bg-success-soft p-3 text-sm font-medium text-success">
          Order moved to Deleted orders.
        </p>
      )}

      {error ? (
        <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm font-medium text-destructive">
          Could not load deleted orders. Reload the page to try again.
        </p>
      ) : count === 0 ? (
        <div className="panel px-6 py-12 text-center">
          <p className="font-heading text-xl font-semibold">Nothing here</p>
          <p className="mt-2 text-sm text-muted-foreground">When you delete a cancelled order, it waits here until you put it back or delete it for good.</p>
        </div>
      ) : (
        <>
          <div className="panel flex flex-wrap items-center justify-between gap-3 p-4">
            <p className="text-sm">
              <span className="tabular font-semibold">{count}</span> {count === 1 ? "order" : "orders"} in Deleted orders.
            </p>
            <PurgeForm label={count === 1 ? "Delete for good" : `Delete all ${formatNumber(count)} for good`} what={count === 1 ? "this order" : `all ${formatNumber(count)} orders`} />
          </div>

          <ul className="space-y-3">
            {(orders ?? []).map((order) => (
              <li key={order.id} className="panel flex flex-wrap items-center justify-between gap-x-6 gap-y-3 p-4">
                <div className="min-w-48">
                  <Link href={`/admin/orders/${order.id}`} className="tabular font-semibold text-primary hover:underline">
                    {order.order_number}
                  </Link>
                  <p className="text-sm text-muted-foreground">
                    {order.ship_name}, {order.ship_city}
                  </p>
                </div>
                <p className="tabular text-sm">
                  <span className="font-semibold">{formatPrice(Number(order.total))}</span>
                  <span className="block text-xs text-muted-foreground">Deleted {order.deleted_at ? formatDateTime(order.deleted_at) : ""}</span>
                </p>
                <div className="flex flex-wrap items-center gap-4">
                  <form action={restoreOrder}>
                    <input type="hidden" name="order_id" value={order.id} />
                    <button type="submit" className="h-9 rounded-full border border-input bg-card px-4 text-sm font-semibold hover:bg-secondary">
                      Put back<span className="sr-only"> order {order.order_number}</span>
                    </button>
                  </form>
                  <PurgeForm orderId={order.id} label="Delete for good" what={`order ${order.order_number}`} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
