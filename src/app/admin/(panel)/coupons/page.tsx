import type { Metadata } from "next";
import { CouponForm, type CouponValues } from "@/components/admin/coupon-form";
import { requireStaffPage } from "@/lib/admin";
import { formatDate, formatNumber, formatPrice } from "@/lib/format";

export const metadata: Metadata = { title: "Coupons" };

/** The day a coupon starts or ends, as picked in India (YYYY-MM-DD for the date field). */
const istDay = (iso: string | null) => (iso ? new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(iso)) : "");

/** Whether a moment has already passed (checked when the page is rendered). */
const hasPassed = (iso: string) => new Date(iso).getTime() < Date.now();

export default async function AdminCoupons() {
  const { supabase } = await requireStaffPage(true);
  const [{ data: coupons }, { data: uses }] = await Promise.all([
    supabase
      .from("coupons")
      .select("id, code, description, kind, value, min_order, max_discount, starts_at, ends_at, usage_limit, per_customer_limit, is_active")
      .order("created_at", { ascending: false }),
    // Orders that used a coupon and still count (not cancelled, not deleted).
    supabase.from("orders").select("coupon_id").not("coupon_id", "is", null).neq("status", "cancelled").is("deleted_at", null),
  ]);
  const used = new Map<number, number>();
  for (const { coupon_id } of uses ?? []) if (coupon_id) used.set(coupon_id, (used.get(coupon_id) ?? 0) + 1);
  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Coupons</h1>
        <p className="mt-1 text-sm text-muted-foreground">Discount codes customers type at checkout. Only admins can add or change them.</p>
      </div>

      <section className="panel p-5" aria-labelledby="new-coupon">
        <h2 id="new-coupon" className="mb-4 text-lg font-bold">
          Add a coupon
        </h2>
        <CouponForm
          key={`new-${coupons?.length ?? 0}`}
          coupon={{ code: "", description: "", kind: "percent", value: null, min_order: 0, max_discount: null, starts_on: "", ends_on: "", usage_limit: null, per_customer_limit: 1, is_active: true }}
        />
      </section>

      <section aria-labelledby="all-coupons">
        <h2 id="all-coupons" className="mb-3 text-lg font-bold">
          Your coupons
        </h2>
        {(coupons ?? []).length === 0 ? (
          <p className="panel p-5 text-sm text-muted-foreground">No coupons yet. Add the first one above.</p>
        ) : (
          <ul className="space-y-3">
            {(coupons ?? []).map((c) => {
              const count = used.get(c.id) ?? 0;
              const status = !c.is_active
                ? "Off"
                : c.ends_at && hasPassed(c.ends_at)
                  ? "Expired"
                  : c.starts_at && !hasPassed(c.starts_at)
                    ? `Starts ${formatDate(c.starts_at)}`
                    : c.usage_limit && count >= c.usage_limit
                      ? "Fully used"
                      : "Active";
              const values: CouponValues = {
                id: c.id,
                code: c.code,
                description: c.description ?? "",
                kind: c.kind,
                value: Number(c.value),
                min_order: Number(c.min_order),
                max_discount: c.max_discount === null ? null : Number(c.max_discount),
                starts_on: istDay(c.starts_at),
                ends_on: istDay(c.ends_at),
                usage_limit: c.usage_limit,
                per_customer_limit: c.per_customer_limit,
                is_active: c.is_active,
              };
              return (
                <li key={c.id} className="panel p-5">
                  <details>
                    <summary className="flex cursor-pointer flex-wrap items-center gap-4">
                      <span className="rounded-md border border-dashed border-primary px-2.5 py-1 font-mono text-sm font-bold tracking-wide">{c.code}</span>
                      <span className="flex-1 text-sm">
                        <span className="block font-semibold">
                          {c.kind === "percent" ? `${Number(c.value)}% off` : `${formatPrice(Number(c.value))} off`}
                          {c.kind === "percent" && c.max_discount ? `, up to ${formatPrice(Number(c.max_discount))}` : ""}
                          {Number(c.min_order) > 0 ? ` on orders of ${formatPrice(Number(c.min_order))} or more` : ""}
                        </span>
                        <span className="text-muted-foreground">
                          {status} · used {formatNumber(count)}
                          {c.usage_limit ? ` of ${formatNumber(c.usage_limit)}` : ""} {(c.usage_limit ?? count) === 1 ? "time" : "times"}
                        </span>
                      </span>
                      <span className="text-sm font-semibold text-primary">Edit</span>
                    </summary>
                    <div className="mt-5 border-t pt-5">
                      <CouponForm coupon={values} />
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
