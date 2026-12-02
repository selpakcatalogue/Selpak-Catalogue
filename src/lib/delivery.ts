import type { PincodeAnswer } from "@/lib/types";

export const PINCODE_PATTERN = /^[1-9]\d{5}$/;

/** "in 3 to 7 days", "in 2 days", "today". */
export function deliveryDays(min: number, max: number): string {
  const low = Math.min(min, max);
  const high = Math.max(min, max);
  if (high <= 0) return "today";
  if (low === high) return `in ${high} ${high === 1 ? "day" : "days"}`;
  if (low <= 0) return `within ${high} ${high === 1 ? "day" : "days"}`;
  return `in ${low} to ${high} days`;
}

/** One line a shopper can read: whether the store delivers to a PIN code, and when. */
export function deliveryLine(answer: PincodeAnswer, pincode: string): string {
  if (!answer.valid) return "Enter a 6-digit PIN code.";
  if (!answer.serviceable) return `Sorry, we do not deliver to ${pincode} yet.`;
  const place = answer.label ? `${answer.label} (${pincode})` : pincode;
  return `Delivery to ${place} ${deliveryDays(answer.days_min ?? 0, answer.days_max ?? 0)}.`;
}
