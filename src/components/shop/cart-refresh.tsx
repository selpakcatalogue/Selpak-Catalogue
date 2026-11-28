"use client";

import { useEffect } from "react";
import { useShop } from "@/components/providers/shop-provider";

/** Put on pages shown right after an order is placed, so the cart count in the header drops to zero. */
export function CartRefresh() {
  const { ready, userId, reloadCart } = useShop();
  useEffect(() => {
    if (ready && userId) void reloadCart();
  }, [ready, userId, reloadCart]);
  return null;
}
