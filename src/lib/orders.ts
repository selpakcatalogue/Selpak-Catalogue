import type { OrderStatus, PaymentStatus } from "@/lib/types";

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Order placed",
  confirmed: "Confirmed",
  packed: "Packed",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

/** The steps a normal order goes through, in order. */
export const ORDER_STEPS: OrderStatus[] = ["pending", "confirmed", "packed", "shipped", "delivered"];

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  unpaid: "Not paid yet",
  paid: "Paid",
  failed: "Payment failed",
  refunded: "Refund due (contact support)",
};

export function statusTone(status: OrderStatus): string {
  if (status === "cancelled") return "bg-destructive-soft text-destructive";
  if (status === "delivered") return "bg-success-soft text-success";
  if (status === "pending") return "bg-warning-soft text-warning";
  return "bg-accent text-accent-foreground";
}

export function paymentLabel(method: "cod" | "online", status: PaymentStatus): string {
  if (method === "cod") return status === "paid" ? "Cash on delivery, paid" : "Cash on delivery";
  return `Online payment: ${PAYMENT_STATUS_LABEL[status].toLowerCase()}`;
}
