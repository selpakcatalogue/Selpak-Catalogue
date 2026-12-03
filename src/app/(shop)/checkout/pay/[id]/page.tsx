import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CartRefresh } from "@/components/shop/cart-refresh";
import { payOrderTest } from "@/lib/actions/checkout";
import { getSettings } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";
import { createClient, getUserId } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Payment", robots: { index: false } };

/**
 * Payment step. Until the real gateway is connected this is a clearly labelled test screen:
 * the two buttons stand in for "payment went through" and "payment failed".
 */
async function PayContent({ params, searchParams }: Pick<PageProps<"/checkout/pay/[id]">, "params" | "searchParams">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const orderId = Number(id);
  if (!Number.isInteger(orderId)) notFound();

  const userId = await getUserId();
  if (!userId) redirect(`/login?next=/checkout/pay/${orderId}`);

  const supabase = await createClient();
  const [settings, { data: order }] = await Promise.all([
    getSettings(),
    supabase.from("orders").select("id, order_number, total, status, payment_method, payment_status").eq("id", orderId).eq("user_id", userId).maybeSingle(),
  ]);
  if (!order) notFound();
  if (order.payment_method !== "online" || order.status === "cancelled" || order.payment_status === "paid" || order.payment_status === "refunded") {
    redirect(`/account/orders/${order.id}`);
  }

  return (
    <div className="mx-auto max-w-md">
      <CartRefresh />
      <h1 className="text-3xl font-bold">Pay for your order</h1>
      <p className="tabular mt-2 text-muted-foreground">Order {order.order_number}</p>

      {query.failed === "1" && (
        <p role="alert" className="mt-5 rounded-md bg-destructive-soft p-4 text-sm font-medium text-destructive">
          The payment did not go through. No money was taken. Try again.
        </p>
      )}
      {query.error === "1" && (
        <p role="alert" className="mt-5 rounded-md bg-destructive-soft p-4 text-sm font-medium text-destructive">
          {typeof query.reason === "string" && query.reason.trim() ? query.reason.slice(0, 200) : "Could not record the payment. Try again."}
        </p>
      )}

      <div className="mt-6 panel p-6">
        <p className="text-sm text-muted-foreground">Amount to pay</p>
        <p className="tabular font-heading text-4xl font-bold">{formatPrice(Number(order.total))}</p>

        {settings.payment_test_mode ? (
          <>
            <p className="mt-4 rounded-md bg-warning-soft p-3 text-sm text-warning">
              Test mode. The payment gateway is not connected yet, so no real money moves. Use the buttons to try both results.
            </p>
            <form action={payOrderTest} className="mt-5 space-y-3">
              <input type="hidden" name="order_id" value={order.id} />
              <button type="submit" name="result" value="success" className="h-12 w-full rounded-full bg-primary font-semibold text-primary-foreground hover:bg-primary/90">
                Pay {formatPrice(Number(order.total))} (test)
              </button>
              <button type="submit" name="result" value="failure" className="h-12 w-full rounded-full border border-input bg-card font-semibold hover:bg-accent">
                Simulate a failed payment
              </button>
            </form>
          </>
        ) : (
          <p className="mt-4 text-sm">Online payment is not available yet. Contact the store to complete this order.</p>
        )}
      </div>

      <p className="mt-5 text-center text-sm">
        <Link href={`/account/orders/${order.id}`} className="font-semibold text-primary underline-offset-4 hover:underline">
          Pay later and view the order
        </Link>
      </p>
    </div>
  );
}

export default function PayPage({ params, searchParams }: PageProps<"/checkout/pay/[id]">) {
  return (
    <div className="shell py-10">
      <Suspense fallback={<div className="mx-auto h-72 max-w-md animate-pulse panel" aria-busy="true" aria-label="Loading payment" />}>
        <PayContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
