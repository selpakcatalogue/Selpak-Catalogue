import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { formatDate, formatPrice } from "@/lib/format";
import { ORDER_STATUS_LABEL, statusTone } from "@/lib/orders";
import { createClient, getUserId } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "My orders", robots: { index: false } };

async function OrdersContent() {
  const userId = await getUserId();
  if (!userId) redirect("/login?next=/account/orders");

  const supabase = await createClient();
  const { data: orders, error } = await supabase
    .from("orders")
    .select("id, order_number, status, total, created_at, order_items(quantity)")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return (
      <p role="alert" className="rounded-lg bg-destructive-soft p-4 text-sm font-medium text-destructive">
        Could not load your orders. Reload the page to try again.
      </p>
    );
  }

  if (orders.length === 0) {
    return (
      <div className="panel px-6 py-14 text-center">
        <p className="font-heading text-2xl font-semibold">No orders yet</p>
        <p className="mt-2 text-muted-foreground">When you place an order, you can follow it here.</p>
        <Link href="/shop" className="mt-6 inline-flex h-12 items-center rounded-full bg-primary px-7 font-semibold text-primary-foreground hover:bg-primary/90">
          Start shopping
        </Link>
      </div>
    );
  }

  return (
    <ul className="panel divide-y px-4">
      {orders.map((order) => {
        const items = order.order_items.reduce((sum, item) => sum + item.quantity, 0);
        return (
          <li key={order.id}>
            <Link href={`/account/orders/${order.id}`} className="flex flex-wrap items-center justify-between gap-3 px-1 py-4 hover:bg-secondary">
              <div>
                <p className="tabular font-semibold">Order {order.order_number}</p>
                <p className="text-sm text-muted-foreground">
                  {formatDate(order.created_at)}, {items} {items === 1 ? "item" : "items"}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusTone(order.status)}`}>{ORDER_STATUS_LABEL[order.status]}</span>
                <span className="tabular font-bold">{formatPrice(Number(order.total))}</span>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default function OrdersPage() {
  return (
    <>
      <h1 className="mb-5 text-2xl font-bold sm:text-3xl">My orders</h1>
      <Suspense fallback={<div className="h-64 animate-pulse panel" aria-busy="true" aria-label="Loading your orders" />}>
        <OrdersContent />
      </Suspense>
    </>
  );
}
