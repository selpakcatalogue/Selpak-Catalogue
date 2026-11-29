import type { Metadata } from "next";
import Link from "next/link";
import { MoveCancelledToBin } from "@/components/admin/bin-forms";
import { requireStaffPage } from "@/lib/admin";
import { formatDateTime, formatPrice } from "@/lib/format";
import { ORDER_STATUS_LABEL, paymentLabel, statusTone } from "@/lib/orders";
import type { OrderStatus } from "@/lib/types";

export const metadata: Metadata = { title: "Orders" };

const FILTERS: { value: string; label: string; statuses: OrderStatus[] | null }[] = [
  { value: "all", label: "All", statuses: null },
  { value: "open", label: "To handle", statuses: ["pending", "confirmed", "packed"] },
  { value: "shipped", label: "Shipped", statuses: ["shipped"] },
  { value: "delivered", label: "Delivered", statuses: ["delivered"] },
  { value: "cancelled", label: "Cancelled", statuses: ["cancelled"] },
];

export default async function AdminOrders({ searchParams }: PageProps<"/admin/orders">) {
  const { supabase, role } = await requireStaffPage();
  const query = await searchParams;
  const active = FILTERS.find((f) => f.value === query.status) ?? FILTERS[0];

  let request = supabase
    .from("orders")
    .select("id, order_number, status, payment_method, payment_status, total, ship_name, ship_city, created_at, order_items(quantity)")
    .is("deleted_at", null) // orders in the bin have their own page
    .order("created_at", { ascending: false })
    .limit(100);
  if (active.statuses) request = request.in("status", active.statuses);
  const { data: orders, error } = await request;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Orders</h1>

      <nav aria-label="Filter orders" className="flex flex-wrap gap-2">
        {FILTERS.map((filter) => (
          <Link
            key={filter.value}
            href={filter.value === "all" ? "/admin/orders" : `/admin/orders?status=${filter.value}`}
            aria-current={filter.value === active.value ? "page" : undefined}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${filter.value === active.value ? "bg-primary text-primary-foreground" : "bg-card hover:bg-accent"}`}
          >
            {filter.label}
          </Link>
        ))}
        {role === "admin" && (
          <Link href="/admin/orders/deleted" className="ml-auto rounded-full bg-card px-4 py-1.5 text-sm font-semibold text-muted-foreground hover:bg-accent">
            Deleted orders
          </Link>
        )}
      </nav>

      {role === "admin" && active.value === "cancelled" && (orders ?? []).length > 0 && <MoveCancelledToBin count={(orders ?? []).length} />}

      {error ? (
        <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm font-medium text-destructive">
          Could not load orders. Reload the page to try again.
        </p>
      ) : (orders ?? []).length === 0 ? (
        <div className="panel px-6 py-12 text-center">
          <p className="font-heading text-xl font-semibold">No orders here</p>
          <p className="mt-2 text-sm text-muted-foreground">{active.value === "all" ? "Orders appear here as soon as a customer checks out." : "Nothing with this status right now."}</p>
        </div>
      ) : (
        <div className="overflow-x-auto panel">
          <table className="stack-table w-full text-sm md:min-w-[44rem]">
            <caption className="sr-only">Orders, newest first</caption>
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th scope="col" className="p-3 font-medium">Order</th>
                <th scope="col" className="p-3 font-medium">Customer</th>
                <th scope="col" className="p-3 font-medium">Items</th>
                <th scope="col" className="p-3 font-medium">Total</th>
                <th scope="col" className="p-3 font-medium">Payment</th>
                <th scope="col" className="p-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(orders ?? []).map((order) => (
                <tr key={order.id}>
                  <td data-label="Order" className="p-3">
                    <Link href={`/admin/orders/${order.id}`} className="tabular font-semibold text-primary hover:underline">
                      {order.order_number}
                    </Link>
                    <span className="block text-xs text-muted-foreground">{formatDateTime(order.created_at)}</span>
                  </td>
                  <td data-label="Customer" className="p-3">
                    {order.ship_name}
                    <span className="block text-xs text-muted-foreground">{order.ship_city}</span>
                  </td>
                  <td data-label="Items" className="tabular p-3">{order.order_items.reduce((sum, item) => sum + item.quantity, 0)}</td>
                  <td data-label="Total" className="tabular p-3 font-semibold">{formatPrice(Number(order.total))}</td>
                  <td data-label="Payment" className="p-3">{paymentLabel(order.payment_method, order.payment_status)}</td>
                  <td data-label="Status" className="p-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusTone(order.status)}`}>{ORDER_STATUS_LABEL[order.status]}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
