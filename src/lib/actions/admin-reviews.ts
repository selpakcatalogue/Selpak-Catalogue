"use server";

import { refresh, updateTag } from "next/cache";
import { getStaff, logAction } from "@/lib/admin";
import { CATALOG_TAG, reviewsTag } from "@/lib/catalog";

/** Hides a review from the store, or shows it again. The customer still sees their own review in the form. */
export async function setReviewHidden(formData: FormData): Promise<void> {
  const { supabase, role } = await getStaff();
  const id = Number(formData.get("id"));
  if (!role || !Number.isInteger(id)) return;
  const hidden = formData.get("hidden") === "true";
  const { data: review } = await supabase.from("product_reviews").update({ is_hidden: hidden }).eq("id", id).select("product_id, author_name").maybeSingle();
  if (!review) return;
  await logAction(supabase, hidden ? "hid" : "showed", "review", id, `review by ${review.author_name}`);
  updateTag(reviewsTag(review.product_id));
  updateTag(CATALOG_TAG);
  refresh();
}

export async function deleteReview(formData: FormData): Promise<void> {
  const { supabase, role } = await getStaff();
  const id = Number(formData.get("id"));
  if (!role || !Number.isInteger(id)) return;
  const { data: review } = await supabase.from("product_reviews").delete().eq("id", id).select("product_id, author_name").maybeSingle();
  if (!review) return;
  await logAction(supabase, "deleted", "review", id, `review by ${review.author_name}`);
  updateTag(reviewsTag(review.product_id));
  updateTag(CATALOG_TAG);
  refresh();
}
