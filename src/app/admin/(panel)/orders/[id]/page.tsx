import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderStatusForm, TrackingForm } from "@/components/admin/order-actions";
import { ConfirmSubmit } from "@/components/admin/ui";
import { trashOrder } from "@/lib/actions/admin";
import { requireStaffPage } from "@/lib/admin";
import { formatDateTime, formatPrice, imageUrl } from "@/lib/format";
import { ORDER_STATUS_LABEL, paymentLabel, statusTone } from "@/lib/orders";

export const metadata: Metadata = { title: "Order" };

export default async function AdminOrder({ params, searchParams }: PageProps<"/admin/orders/[id]">) {
  const { supabase, role } = await requireStaffPage();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const orderId = Number(id);
  if (!Number.isInteger(orderId)) notFound();

  const { data: order } = await supabase
    .from("orders")
    .select(
      "id, order_number, user_id, status, payment_method, payment_status, subtotal, shipping_fee, total, ship_name, ship_phone, ship_line1, ship_line2, ship_city, ship_state, ship_pincode, courier, tracking_number, tracking_url, note, created_at, deleted_at, order_items(id, product_id, product_name, size_label, image_path, unit_price, quantity, line_total), order_events(id, status, note, created_at)",
    )
    .eq("id", orderId)
    .maybeSingle();
  if (!order) notFound();

  const { data: customer } = await supabase.from("profiles").select("email, full_name, phone").eq("id", order.user_id).maybeSingle();
  const events = [...order.order_events].sort((a, b) => a.created_at.localeCompare(b.created_at));

  return (
    <div className="space-y-6">
      {order.deleted_at && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-warning-soft p-4 text-sm text-warning">
          <span>This order is in Deleted orders (deleted {formatDateTime(order.deleted_at)}). The customer no longer sees it.</span>
          {role === "admin" && (
            <Link href="/admin/orders/deleted" className="font-semibold underline">
              Open Deleted orders
            </Link>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/admin/orders" className="text-sm font-semibold text-primary hover:underline">
            All orders
          </Link>
          <h1 className="tabular mt-1 text-2xl font-bold">Order {order.order_number}</h1>
          <p className="text-sm text-muted-foreground">Placed on {formatDateTime(order.created_at)}</p>
        </div>
        <span className={`rounded-full px-4 py-1.5 text-sm font-semibold ${statusTone(order.status)}`}>{ORDER_STATUS_LABEL[order.status]}</span>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <section className="panel p-5" aria-labelledby="order-items">
            <h2 id="order-items" className="mb-3 text-lg font-bold">
              Items to pack
            </h2>
            <ul className="divide-y">
              {order.order_items.map((item) => (
                <li key={item.id} className="flex items-center gap-4 py-3">
                  <Image src={imageUrl(item.image_path)} alt="" width={56} height={56} className="size-14 shrink-0 rounded bg-secondary object-contain" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{item.product_name}</p>
                    <p className="text-sm text-muted-foreground">{item.size_label}</p>
                  </div>
                  <p className="tabular text-sm">
                    <span className="text-base font-bold">{item.quantity}</span> x {formatPrice(Number(item.unit_price))}
                  </p>
                  <p className="tabular w-20 text-right font-bold">{formatPrice(Number(item.line_total))}</p>
                </li>
              ))}
            </ul>
            <dl className="tabular mt-3 space-y-1.5 border-t pt-3 text-sm">
              <div className="flex justify-between">
                <dt>Items</dt>
                <dd>{formatPrice(Number(order.subtotal))}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Delivery</dt>
                <dd>{Number(order.shipping_fee) === 0 ? "Free" : formatPrice(Number(order.shipping_fee))}</dd>
              </div>
              <div className="flex justify-between text-base font-bold">
                <dt>Total</dt>
                <dd>{formatPrice(Number(order.total))}</dd>
              </div>
            </dl>
            <p className="mt-2 text-sm font-medium">{paymentLabel(order.payment_method, order.payment_status)}</p>
          </section>

          <section className="grid gap-6 panel p-5 sm:grid-cols-2" aria-labelledby="deliver-to">
            <div>
              <h2 id="deliver-to" className="mb-2 text-lg font-bold">
                Deliver to
              </h2>
              <p className="text-sm">
                {order.ship_name}
                <br />
                {order.ship_line1}
                {order.ship_line2 ? `, ${order.ship_line2}` : ""}
                <br />
                {order.ship_city}, {order.ship_state} {order.ship_pincode}
                <br />
                Mobile: <a href={`tel:${order.ship_phone}`} className="font-semibold text-primary hover:underline">{order.ship_phone}</a>
              </p>
              {order.note && (
                <p className="mt-3 rounded-md bg-warning-soft p-3 text-sm text-warning">
                  <span className="font-semibold">Customer note:</span> {order.note}
                </p>
              )}
            </div>
            <div>
              <h2 className="mb-2 text-lg font-bold">Customer account</h2>
              <p className="text-sm">
                {customer?.full_name ?? "No name saved"}
                <br />
                {customer?.email}
                {customer?.phone ? (
                  <>
                    <br />
                    {customer.phone}
                  </>
                ) : null}
              </p>
            </div>
          </section>

          <section className="panel p-5" aria-labelledby="order-history">
            <h2 id="order-history" className="mb-3 text-lg font-bold">
              History
            </h2>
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
        </div>

        <div className="space-y-6">
          <section className="panel p-5" aria-labelledby="order-update">
            <h2 id="order-update" className="mb-3 text-lg font-bold">
              Update status
            </h2>
            <OrderStatusForm key={order.status} orderId={order.id} status={order.status} />
          </section>
          <section className="panel p-5" aria-labelledby="order-courier">
            <h2 id="order-courier" className="mb-3 text-lg font-bold">
              Courier details
            </h2>
            <TrackingForm orderId={order.id} courier={order.courier ?? ""} trackingNumber={order.tracking_number ?? ""} trackingUrl={order.tracking_url ?? ""} />
          </section>
          {role === "admin" && order.status === "cancelled" && !order.deleted_at && (
            <section className="panel p-5" aria-labelledby="order-delete">
              <h2 id="order-delete" className="mb-2 text-lg font-bold">
                Delete this order
              </h2>
              <p className="mb-3 text-sm text-muted-foreground">
                Only cancelled orders can be deleted. The order moves to Deleted orders, where you can put it back or delete it for good.
              </p>
              {query.error === "delete" && (
                <p role="alert" className="mb-3 rounded-md bg-destructive-soft p-3 text-sm font-medium text-destructive">
                  Could not delete the order. Try again.
                </p>
              )}
              <form action={trashOrder}>
                <input type="hidden" name="order_id" value={order.id} />
                <ConfirmSubmit label="Delete order" question="Move this order to Deleted orders?" confirmLabel="Yes, delete it" pendingLabel="Moving" />
              </form>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
