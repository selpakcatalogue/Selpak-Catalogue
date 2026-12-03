import type { Metadata } from "next";
import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Check } from "lucide-react";
import { CancelOrder } from "@/components/account/cancel-order";
import { CartRefresh } from "@/components/shop/cart-refresh";
import { formatDateTime, formatPhone, formatPrice, imageUrl } from "@/lib/format";
import { ORDER_STATUS_LABEL, ORDER_STEPS, paymentLabel, statusTone } from "@/lib/orders";
import { OrderBill } from "@/components/shop/order-bill";
import { createClient, getUserId } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Order details", robots: { index: false } };

async function OrderContent({ params, searchParams }: Pick<PageProps<"/account/orders/[id]">, "params" | "searchParams">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const orderId = Number(id);
  if (!Number.isInteger(orderId)) notFound();

  const userId = await getUserId();
  if (!userId) redirect(`/login?next=/account/orders/${orderId}`);

  const supabase = await createClient();
  const { data: order } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, payment_method, payment_status, subtotal, discount, coupon_code, shipping_fee, total, ship_name, ship_phone, ship_line1, ship_line2, ship_city, ship_state, ship_pincode, courier, tracking_number, tracking_url, note, created_at, order_items(id, product_name, size_label, image_path, mrp, unit_price, quantity, line_total, products(slug, is_active)), order_events(id, status, note, created_at)",
    )
    .eq("id", orderId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!order) notFound();

  const reached = ORDER_STEPS.indexOf(order.status);
  const events = [...order.order_events].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const canCancel = order.status === "pending" || order.status === "confirmed";
  const needsPayment = order.payment_method === "online" && order.status !== "cancelled" && (order.payment_status === "unpaid" || order.payment_status === "failed");

  return (
    <div className="space-y-10">
      <CartRefresh />
      {query.placed === "1" && (
        <div role="status" className="panel px-6 py-8 text-center">
          <span className="mx-auto mb-4 grid size-16 place-items-center rounded-full bg-success-soft text-success" aria-hidden>
            <Check className="size-8" strokeWidth={3} />
          </span>
          <p className="font-heading text-2xl font-bold text-ink">Thank you. Your order is placed.</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Order number <span className="tabular font-semibold text-ink">{order.order_number}</span>, total{" "}
            <span className="tabular font-semibold text-ink">{formatPrice(Number(order.total))}</span>
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link href="/shop" className="inline-flex h-11 items-center rounded-full bg-primary px-6 font-semibold text-primary-foreground hover:bg-blue-700 hover:no-underline">
              Continue shopping
            </Link>
            <Link href="/account/orders" className="inline-flex h-11 items-center rounded-full border-[1.5px] border-primary bg-card px-6 font-semibold text-blue-700 hover:bg-secondary hover:no-underline">
              My orders
            </Link>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="tabular text-2xl font-bold sm:text-3xl">Order {order.order_number}</h1>
          <p className="mt-1 text-sm text-muted-foreground">Placed on {formatDateTime(order.created_at)}</p>
        </div>
        <span className={`rounded-full px-4 py-1.5 text-sm font-semibold ${statusTone(order.status)}`}>{ORDER_STATUS_LABEL[order.status]}</span>
      </div>

      {needsPayment && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-warning-soft p-5">
          <p className="text-sm font-medium text-warning">This order is waiting for payment.</p>
          <Link href={`/checkout/pay/${order.id}`} className="inline-flex h-10 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
            Pay {formatPrice(Number(order.total))}
          </Link>
        </div>
      )}

      {order.status !== "cancelled" && (
        <ol className="grid grid-cols-5 gap-1" aria-label="Order progress">
          {ORDER_STEPS.map((step, index) => {
            const done = index <= reached;
            return (
              <li key={step} className="text-center" aria-current={index === reached ? "step" : undefined}>
                <span className={`mx-auto grid size-8 place-items-center rounded-full text-sm font-bold ${done ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>
                  {done ? <Check className="size-4" aria-hidden /> : index + 1}
                </span>
                <span className={`mt-1.5 block text-xs sm:text-sm ${done ? "font-semibold" : "text-muted-foreground"}`}>{ORDER_STATUS_LABEL[step]}</span>
              </li>
            );
          })}
        </ol>
      )}

      {(order.courier || order.tracking_number) && (
        <p className="panel p-4 text-sm">
          Shipped{order.courier ? ` with ${order.courier}` : ""}
          {order.tracking_number ? `, tracking number ${order.tracking_number}` : ""}.{" "}
          {order.tracking_url && (
            <a href={order.tracking_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline">
              Track the parcel
            </a>
          )}
        </p>
      )}

      <div className="grid gap-10 lg:grid-cols-[1fr_20rem]">
        <section aria-labelledby="items-heading">
          <h2 id="items-heading" className="mb-3 text-lg font-bold">
            Items
          </h2>
          <ul className="panel divide-y px-4">
            {order.order_items.map((item) => (
              <li key={item.id} className="flex items-center gap-4 py-4">
                <Image src={imageUrl(item.image_path)} alt="" width={64} height={64} className="size-16 shrink-0 rounded-md bg-secondary object-contain p-1" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{item.product_name}</p>
                  <p className="tabular text-sm text-muted-foreground">
                    {item.size_label ? `${item.size_label}, ` : ""}
                    {item.quantity} x {formatPrice(Number(item.unit_price))}
                  </p>
                  {order.status === "delivered" && item.products?.is_active && (
                    <Link href={`/product/${item.products.slug}#reviews`} className="mt-1 inline-block text-sm font-semibold text-primary underline-offset-4 hover:underline">
                      Rate this product
                    </Link>
                  )}
                </div>
                <p className="tabular font-bold">{formatPrice(Number(item.line_total))}</p>
              </li>
            ))}
          </ul>

          <h2 className="mb-3 mt-10 text-lg font-bold">Order history</h2>
          <ul className="space-y-2 text-sm">
            {events.map((event) => (
              <li key={event.id} className="flex flex-wrap justify-between gap-2">
                <span>
                  <span className="font-semibold">{ORDER_STATUS_LABEL[event.status]}</span>
                  {event.note ? `: ${event.note}` : ""}
                </span>
                <span className="tabular text-muted-foreground">{formatDateTime(event.created_at)}</span>
              </li>
            ))}
          </ul>
        </section>

        <aside className="h-fit space-y-6 panel p-6">
          <div>
            <h2 className="mb-2 font-bold">Payment</h2>
            <OrderBill order={order} items={order.order_items} />
            <p className="mt-2 text-sm text-muted-foreground">{paymentLabel(order.payment_method, order.payment_status)}</p>
          </div>
          <div>
            <h2 className="mb-2 font-bold">Deliver to</h2>
            <p className="text-sm">
              {order.ship_name}
              <br />
              {order.ship_line1}
              {order.ship_line2 ? `, ${order.ship_line2}` : ""}
              <br />
              {order.ship_city}, {order.ship_state} {order.ship_pincode}
              <br />
              Mobile: {formatPhone(order.ship_phone)}
            </p>
          </div>
          {order.note && (
            <div>
              <h2 className="mb-2 font-bold">Your note</h2>
              <p className="text-sm">{order.note}</p>
            </div>
          )}
        </aside>
      </div>

      {canCancel && <CancelOrder orderId={order.id} />}
    </div>
  );
}

export default function OrderPage({ params, searchParams }: PageProps<"/account/orders/[id]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse panel" aria-busy="true" aria-label="Loading the order" />}>
      <OrderContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
