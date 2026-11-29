import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface BillOrder {
  subtotal: number | string;
  discount: number | string;
  coupon_code: string | null;
  shipping_fee: number | string;
  total: number | string;
}

export interface BillItem {
  mrp: number | string;
  unit_price: number | string;
  quantity: number;
}

/**
 * The full bill of a placed order: MRP, discount on MRP, coupon, delivery and total.
 * Amounts come from the order as it was placed, so later price changes never alter it.
 */
export function OrderBill({ order, items, className }: { order: BillOrder; items: BillItem[]; className?: string }) {
  const subtotal = Number(order.subtotal);
  const coupon = Number(order.discount);
  const shipping = Number(order.shipping_fee);
  const mrpTotal = items.reduce((sum, item) => sum + Math.max(Number(item.mrp), Number(item.unit_price)) * item.quantity, 0);
  const mrpSaving = Math.max(0, mrpTotal - subtotal);
  const count = items.reduce((n, item) => n + item.quantity, 0);

  return (
    <div className={className}>
      <dl className="tabular space-y-1.5 text-sm">
        <div className="flex justify-between">
          <dt>
            Price ({count} {count === 1 ? "item" : "items"})
          </dt>
          <dd>{formatPrice(mrpSaving > 0 ? mrpTotal : subtotal)}</dd>
        </div>
        {mrpSaving > 0 && (
          <div className="flex justify-between text-success">
            <dt>Discount on MRP</dt>
            <dd>-{formatPrice(mrpSaving)}</dd>
          </div>
        )}
        {coupon > 0 && (
          <div className="flex justify-between text-success">
            <dt>Coupon{order.coupon_code ? ` (${order.coupon_code})` : ""}</dt>
            <dd>-{formatPrice(coupon)}</dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt>Delivery</dt>
          <dd>{shipping === 0 ? "Free" : formatPrice(shipping)}</dd>
        </div>
        <div className={cn("flex justify-between border-t pt-2 text-base font-bold")}>
          <dt>Total</dt>
          <dd>{formatPrice(Number(order.total))}</dd>
        </div>
      </dl>
      <p className="mt-1.5 text-xs text-muted-foreground">Prices include all taxes.</p>
      {mrpSaving + coupon > 0 && <p className="mt-1.5 text-sm font-semibold text-success">Saved {formatPrice(mrpSaving + coupon)} on this order</p>}
    </div>
  );
}
