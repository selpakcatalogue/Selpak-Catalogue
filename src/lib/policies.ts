import { deliveryDays } from "@/lib/delivery";
import { formatPrice } from "@/lib/format";
import type { StoreSettings } from "@/lib/types";

/**
 * Policy pages. Payment gateways ask for these before they approve an account.
 *
 * DRAFT: the wording below states only what the site really does today (delivery charge from
 * the store settings, cancel before packing, test payments). Delivery area, delivery time,
 * the return window and the full legal terms must come from the seller before launch.
 */
export interface Policy {
  slug: string;
  title: string;
  summary: string;
  sections: { heading: string; body: string[] }[];
}

export const POLICY_LINKS = [
  { slug: "shipping", title: "Shipping policy" },
  { slug: "returns", title: "Returns & refunds" },
  { slug: "privacy", title: "Privacy policy" },
  { slug: "terms", title: "Terms & conditions" },
] as const;

export function getPolicies(settings: StoreSettings): Policy[] {
  const seller = settings.seller_name ?? settings.store_name;
  const delivery =
    settings.free_shipping_min > 0 && settings.shipping_fee > 0
      ? `Delivery costs ${formatPrice(settings.shipping_fee)}. Orders of ${formatPrice(settings.free_shipping_min)} or more are delivered free.`
      : settings.shipping_fee > 0
        ? `Delivery costs ${formatPrice(settings.shipping_fee)} per order.`
        : "Delivery is free.";
  const payments = [
    settings.cod_enabled ? "cash on delivery" : null,
    settings.online_payment_enabled
      ? settings.payment_test_mode
        ? "online payment (currently in test mode — no real charges)"
        : "online payment (UPI, cards and net banking)"
      : null,
  ].filter(Boolean);
  const contactHint = settings.support_phone || settings.support_email
    ? `Contact ${seller}${settings.support_phone ? ` on ${settings.support_phone}` : ""}${settings.support_email ? ` or ${settings.support_email}` : ""} for details.`
    : "Use our Contact page for details.";

  return [
    {
      slug: "shipping",
      title: "Shipping policy",
      summary: "Where we deliver, how long it takes and what it costs.",
      sections: [
        { heading: "Delivery charges", body: [delivery, "The delivery charge is always shown at checkout before you place the order."] },
        {
          heading: "Delivery area",
          body: [
            settings.delivery_mode === "listed" ? "We deliver to selected PIN codes." : "We deliver to most PIN codes in India.",
            "Enter your PIN code on any product page to check. An order to a PIN code we do not reach cannot be placed.",
          ],
        },
        {
          heading: "Delivery time",
          body: [
            `Most orders are delivered ${deliveryDays(settings.delivery_days_min, settings.delivery_days_max)}. The time for your PIN code is shown on the product page and at checkout.`,
            "You can follow every order under My orders. When a courier is assigned, the tracking number appears there.",
          ],
        },
      ],
    },
    {
      slug: "returns",
      title: "Returns & refunds",
      summary: "Cancelling an order, returning a product and getting your money back.",
      sections: [
        { heading: "Cancelling an order", body: ["You can cancel an order yourself from My orders until it is packed. After that, contact us and we will help."] },
        { heading: "Damaged or wrong item", body: ["Contact us with your order number and a photo of the product."] },
        { heading: "Returns", body: ["Unopened and damaged items can be raised for return through our Contact page with your order number."] },
        { heading: "Refunds", body: ["Approved refunds for prepaid orders are settled back to the original payment source or handled directly by the seller.", contactHint] },
      ],
    },
    {
      slug: "privacy",
      title: "Privacy policy",
      summary: "What we know about you and what we do with it.",
      sections: [
        { heading: "What we collect", body: ["Your name, email, mobile number and delivery address, so that we can deliver your order and contact you about it."] },
        { heading: "Tracking", body: ["This site has no advertising trackers or analytics scripts."] },
        { heading: "Payments", body: ["Online payments are processed by the payment gateway. We do not store card details."] },
        { heading: "Contact", body: ["For any privacy question, reach us through the Contact page."] },
      ],
    },
    {
      slug: "terms",
      title: "Terms & conditions",
      summary: "The rules for buying from this store.",
      sections: [
        { heading: "Who sells", body: [`Products on this site are sold by ${seller}${settings.seller_city ? `, ${settings.seller_city}` : ""}.`] },
        { heading: "Orders", body: ["Placing an order is an offer to buy the products at the price shown at checkout.", "If a product runs out before your order is confirmed, we will tell you and you will not be charged for it."] },
        { heading: "Prices and payment", body: ["Prices are in Indian Rupees and include all taxes.", payments.length ? `You can pay by ${payments.join(" or ")}.` : "Payment options are shown at checkout."] },
        { heading: "Support and disputes", body: ["All orders are subject to product availability and Indian law.", contactHint] },
      ],
    },
  ];
}
