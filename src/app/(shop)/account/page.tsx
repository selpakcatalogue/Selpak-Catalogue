import type { Metadata } from "next";
import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AccountTiles } from "@/components/account/account-menu";
import { formatDate, formatPrice, imageUrl } from "@/lib/format";
import { ORDER_STATUS_LABEL, statusTone } from "@/lib/orders";
import { createClient, getUserId } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "My account", robots: { index: false } };

/** Account home: recent orders up front, then everything else as a menu. */
async function AccountHome({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const userId = await getUserId();
  if (!userId) redirect("/login?next=/account");
  const passwordChanged = (await searchParams).password === "changed";
  const supabase = await createClient();
  const [{ data: orders }, { count: unread }] = await Promise.all([
    supabase
      .from("orders")
      .select("id, order_number, status, total, created_at, order_items(product_name, image_path)")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(3),
    supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
  ]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold sm:text-3xl">My account</h1>
      {passwordChanged && (
        <p role="status" className="rounded-md bg-success-soft p-3 text-sm font-medium text-success">
          Your new password is saved and you are signed in.
        </p>
      )}

      <section aria-labelledby="recent-orders" className="panel p-5">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 id="recent-orders" className="text-lg font-bold">
            Recent orders
          </h2>
          <Link href="/account/orders" className="text-sm font-semibold text-primary hover:underline">
            View all
          </Link>
        </div>
        {(orders ?? []).length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No orders yet.{" "}
            <Link href="/shop" className="font-semibold text-primary hover:underline">
              Start shopping
            </Link>
          </p>
        ) : (
          <ul className="divide-y">
            {(orders ?? []).map((order) => (
              <li key={order.id}>
                <Link href={`/account/orders/${order.id}`} className="flex items-center gap-3 py-3 hover:no-underline">
                  <Image src={imageUrl(order.order_items[0]?.image_path)} alt="" width={48} height={48} className="size-12 shrink-0 rounded bg-secondary object-contain p-1" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">
                      {order.order_items[0]?.product_name}
                      {order.order_items.length > 1 ? ` and ${order.order_items.length - 1} more` : ""}
                    </span>
                    <span className="tabular text-xs text-muted-foreground">
                      {formatDate(order.created_at)}, {formatPrice(Number(order.total))}
                    </span>
                  </span>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusTone(order.status)}`}>{ORDER_STATUS_LABEL[order.status]}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="md:hidden">
        <AccountTiles unread={unread ?? 0} />
      </div>
    </div>
  );
}

export default function AccountPage({ searchParams }: PageProps<"/account">) {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse panel" aria-busy="true" aria-label="Loading your account" />}>
      <AccountHome searchParams={searchParams} />
    </Suspense>
  );
}
