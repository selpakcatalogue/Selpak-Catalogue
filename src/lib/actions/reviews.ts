"use server";

import { revalidateTag, updateTag } from "next/cache";
import { CATALOG_TAG, reviewsTag } from "@/lib/catalog";
import { createClient, getUserId } from "@/lib/supabase/server";
import { fieldErrors, formToObject, reviewSchema, type FormState } from "@/lib/validation";

const SIGNED_OUT: FormState = { ok: false, message: "Your session ended. Sign in again to write a review." };

/**
 * After a review changes: the product's own page shows it at once, and the star figures on
 * shelves catch up in the background (no need to make every shopper wait for one review).
 */
function reviewChanged(mainProductId: number) {
  updateTag(reviewsTag(mainProductId));
  revalidateTag(CATALOG_TAG, "max");
}

/** Writes the customer's review of a product, or changes the one they wrote before. */
export async function submitReview(_prev: FormState, formData: FormData): Promise<FormState> {
  const userId = await getUserId();
  if (!userId) return SIGNED_OUT;

  const parsed = reviewSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, message: "Check the fields marked below.", errors: fieldErrors(parsed.error) };

  const supabase = await createClient();
  // The database checks that this customer received the product; nothing from the browser is trusted.
  const { data: mainId, error } = await supabase.rpc("submit_review", {
    p_product_id: parsed.data.product_id,
    p_rating: parsed.data.rating,
    p_body: parsed.data.body || undefined,
  });
  if (error || !mainId) {
    return { ok: false, message: error?.code === "P0001" ? error.message : "Could not save your review. Try again." };
  }
  reviewChanged(mainId);
  return { ok: true, message: "Thank you. Your review is saved." };
}

export async function removeMyReview(_prev: FormState, formData: FormData): Promise<FormState> {
  const userId = await getUserId();
  if (!userId) return SIGNED_OUT;
  const productId = Number(formData.get("product_id"));
  if (!Number.isInteger(productId) || productId <= 0) return { ok: false, message: "Product not found." };

  const supabase = await createClient();
  const { data: mainId, error } = await supabase.rpc("delete_my_review", { p_product_id: productId });
  if (error) return { ok: false, message: "Could not remove your review. Try again." };
  if (mainId) reviewChanged(mainId);
  return { ok: true, message: "Your review was removed." };
}
