"use server";

import { refresh, updateTag } from "next/cache";
import { getStaff } from "@/lib/admin";
import { CATALOG_TAG } from "@/lib/catalog";

/** Moves one of a product's photos to the front, so it is the one shown on shelves and first on the product page. */
export async function setMainProductImage(imageId: number): Promise<void> {
  const { supabase, role } = await getStaff();
  if (!role || !Number.isInteger(imageId)) return;
  const { data: image } = await supabase.from("product_images").select("product_id").eq("id", imageId).maybeSingle();
  if (!image) return;
  const { data: first } = await supabase
    .from("product_images")
    .select("id, sort_order")
    .eq("product_id", image.product_id)
    .order("sort_order")
    .order("id")
    .limit(1)
    .maybeSingle();
  if (!first || first.id === imageId) return;
  await supabase.from("product_images").update({ sort_order: first.sort_order - 1 }).eq("id", imageId);
  updateTag(CATALOG_TAG);
  refresh();
}
