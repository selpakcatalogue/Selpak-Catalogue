"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { CATALOG_TAG } from "@/lib/catalog";
import { createClient, getUserId } from "@/lib/supabase/server";
import type { FormState } from "@/lib/validation";

/** Database functions raise P0001 with a message written for the customer; anything else stays private. */
function customerMessage(error: { code?: string; message: string }, fallback: string): string {
  return error.code === "P0001" ? error.message : fallback;
}

export async function placeOrder(_prev: FormState, formData: FormData): Promise<FormState> {
  const userId = await getUserId();
  if (!userId) return { ok: false, message: "Your session ended. Sign in again." };

  const addressId = Number(formData.get("address_id"));
  const method = formData.get("payment_method");
  const note = String(formData.get("note") ?? "").slice(0, 500);
  if (!Number.isInteger(addressId) || addressId <= 0) return { ok: false, message: "Choose a delivery address." };
  if (method !== "cod" && method !== "online") return { ok: false, message: "Choose how you want to pay." };

  // "Buy now" orders one product without touching the cart.
  const buyProduct = Number(formData.get("buy_product_id"));
  const buyQuantity = Number(formData.get("buy_quantity"));
  const isBuyNow = Number.isInteger(buyProduct) && buyProduct > 0;
  if (isBuyNow && (!Number.isInteger(buyQuantity) || buyQuantity < 1 || buyQuantity > 50)) {
    return { ok: false, message: "Choose a quantity between 1 and 50." };
  }

  const coupon = String(formData.get("coupon_code") ?? "").trim().toUpperCase().slice(0, 20);
  const token = String(formData.get("client_token") ?? "");
  const clientToken = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token) ? token : undefined;

  const supabase = await createClient();
  // If this checkout page was already submitted (stale cache / double tap), do not touch the new cart.
  if (clientToken) {
    const { data: existing } = await supabase
      .from("orders")
      .select("id, payment_method")
      .eq("user_id", userId)
      .eq("client_token", clientToken)
      .maybeSingle();
    if (existing) {
      redirect(existing.payment_method === "online" ? `/checkout/pay/${existing.id}` : `/account/orders/${existing.id}?placed=1`);
    }
  }

  // The database works out prices, coupon, delivery charge and stock. Nothing from the browser is trusted.
  // The same client token always returns the same order, so a double press cannot place two.
  const { data: orderId, error } = await supabase.rpc("create_order", {
    p_address_id: addressId,
    p_payment_method: method,
    p_note: note,
    p_product_id: isBuyNow ? buyProduct : undefined,
    p_quantity: isBuyNow ? buyQuantity : undefined,
    p_coupon_code: coupon || undefined,
    p_client_token: clientToken,
  });
  if (error || !orderId) {
    return { ok: false, message: error ? customerMessage(error, "Could not place the order. Try again.") : "Could not place the order. Try again." };
  }

  if (!isBuyNow) await supabase.from("cart_items").delete().eq("user_id", userId);
  updateTag(CATALOG_TAG); // stock changed
  redirect(method === "online" ? `/checkout/pay/${orderId}` : `/account/orders/${orderId}?placed=1`);
}

export async function payOrderTest(formData: FormData): Promise<void> {
  const orderId = Number(formData.get("order_id"));
  const success = formData.get("result") === "success";
  if (!Number.isInteger(orderId)) redirect("/account/orders");

  const supabase = await createClient();
  const { error } = await supabase.rpc("pay_order_test", { p_order_id: orderId, p_success: success });
  if (error) {
    const reason = customerMessage(error, "Could not record the payment. Try again.");
    redirect(`/checkout/pay/${orderId}?error=1&reason=${encodeURIComponent(reason)}`);
  }
  redirect(success ? `/account/orders/${orderId}?placed=1` : `/checkout/pay/${orderId}?failed=1`);
}

export async function cancelOrder(_prev: FormState, formData: FormData): Promise<FormState> {
  const orderId = Number(formData.get("order_id"));
  if (!Number.isInteger(orderId)) return { ok: false, message: "Order not found." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_order_status", {
    p_order_id: orderId,
    p_status: "cancelled",
    p_note: "Cancelled by customer",
  });
  if (error) return { ok: false, message: customerMessage(error, "Could not cancel the order. Try again.") };
  updateTag(CATALOG_TAG); // stock went back
  refresh();
  return { ok: true, message: "Order cancelled." };
}
