"use server";

import { randomUUID } from "node:crypto";
import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { getStaff, NOT_ALLOWED } from "@/lib/admin";
import { CATALOG_TAG } from "@/lib/catalog";
import { PRODUCT_IMAGES_BUCKET } from "@/lib/env";
import { slugify } from "@/lib/format";
import { createPublicClient } from "@/lib/supabase/public";
import type { createClient } from "@/lib/supabase/server";
import {
  categorySchema,
  collectionSchema,
  fieldErrors,
  formToObject,
  productSchema,
  settingsSchema,
  type FormState,
} from "@/lib/validation";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const MAX_IMAGES_PER_PRODUCT = 6;

/** Reads the first bytes of the file itself, so a renamed file cannot pass as a picture. */
async function imageExtension(file: File): Promise<"png" | "jpg" | "webp" | null> {
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  if (head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47) return "png";
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return "jpg";
  const text = String.fromCharCode(...head);
  if (text.startsWith("RIFF") && text.slice(8, 12) === "WEBP") return "webp";
  return null;
}

const MIME = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" } as const;

/** Uploads one picture to Storage and returns its path, or a message explaining why it was refused. */
async function uploadImage(supabase: Supabase, file: File, folder: string): Promise<{ path: string } | { error: string }> {
  if (file.size > MAX_IMAGE_BYTES) return { error: `"${file.name}" is larger than 3 MB. Choose a smaller photo.` };
  const ext = await imageExtension(file);
  if (!ext) return { error: `"${file.name}" is not a PNG, JPG or WebP photo.` };
  const path = `${folder}/${randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(PRODUCT_IMAGES_BUCKET).upload(path, file, { contentType: MIME[ext], cacheControl: "31536000" });
  if (error) return { error: `Could not upload "${file.name}". Try again.` };
  return { path };
}

function pickedFiles(formData: FormData, name: string): File[] {
  return formData.getAll(name).filter((value): value is File => value instanceof File && value.size > 0);
}

/** Files the admin uploaded live in Storage; the first catalogue's pictures ship with the site. */
function storagePaths(paths: (string | null)[]): string[] {
  return paths.filter((p): p is string => Boolean(p) && !p!.startsWith("/") && !p!.startsWith("http"));
}

async function uniqueSlug(supabase: Supabase, table: "products" | "categories" | "brands" | "collections", text: string): Promise<string> {
  const base = slugify(text) || "item";
  const { data } = await supabase.from(table).select("slug").like("slug", `${base}%`);
  const taken = new Set((data ?? []).map((row) => row.slug));
  if (!taken.has(base)) return base;
  for (let n = 2; n < 500; n += 1) {
    if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
  }
  return `${base}-${randomUUID().slice(0, 8)}`;
}

// ---------- products ----------

export async function saveProduct(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, role } = await getStaff();
  if (!role) return NOT_ALLOWED;

  const parsed = productSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, message: "Check the fields marked below.", errors: fieldErrors(parsed.error) };
  const values = parsed.data;
  const id = Number(formData.get("id")) || null;

  // Brand: reuse the one with the same name, or create it.
  let brandId: number | null = null;
  if (values.brand) {
    const { data: existing } = await supabase.from("brands").select("id").ilike("name", values.brand.replace(/[\\%_]/g, (c) => `\\${c}`)).limit(1).maybeSingle();
    if (existing) brandId = existing.id;
    else {
      const { data: created, error } = await supabase.from("brands").insert({ name: values.brand, slug: await uniqueSlug(supabase, "brands", values.brand) }).select("id").single();
      if (error) return { ok: false, message: "Could not save the brand. Try again." };
      brandId = created.id;
    }
  }

  const row = {
    name: values.name,
    category_id: values.category_id,
    brand_id: brandId,
    size_label: values.size_label || null,
    description: values.description || null,
    sku: values.sku || null,
    barcode: values.barcode || null,
    mrp: values.mrp,
    price: values.price,
    stock: values.stock,
    badge: values.badge || null,
    is_featured: values.is_featured,
    is_active: values.is_active,
  };

  let productId = id;
  if (id) {
    const { error } = await supabase.from("products").update(row).eq("id", id);
    if (error) return { ok: false, message: error.code === "23505" ? "Another product already uses this product code (SKU)." : "Could not save the product. Try again." };
  } else {
    const slug = await uniqueSlug(supabase, "products", [values.name, values.size_label].filter(Boolean).join(" "));
    const { data, error } = await supabase.from("products").insert({ ...row, slug }).select("id").single();
    if (error) return { ok: false, message: error.code === "23505" ? "Another product already uses this product code (SKU)." : "Could not save the product. Try again." };
    productId = data.id;
  }

  // Photos
  const files = pickedFiles(formData, "images");
  const problems: string[] = [];
  if (files.length > 0 && productId) {
    const { data: current } = await supabase.from("product_images").select("sort_order").eq("product_id", productId).order("sort_order", { ascending: false });
    let nextOrder = (current?.[0]?.sort_order ?? -1) + 1;
    const room = MAX_IMAGES_PER_PRODUCT - (current?.length ?? 0);
    if (files.length > room) problems.push(`A product can have up to ${MAX_IMAGES_PER_PRODUCT} photos. Only the first ${Math.max(room, 0)} were added.`);
    for (const file of files.slice(0, Math.max(room, 0))) {
      const result = await uploadImage(supabase, file, `products/${productId}`);
      if ("error" in result) {
        problems.push(result.error);
        continue;
      }
      const { error } = await supabase.from("product_images").insert({ product_id: productId, path: result.path, alt: [values.name, values.size_label].filter(Boolean).join(", "), sort_order: nextOrder });
      if (error) problems.push(`Could not attach "${file.name}".`);
      nextOrder += 1;
    }
  }

  updateTag(CATALOG_TAG);
  if (!id) redirect(`/admin/products/${productId}?saved=1`);
  refresh();
  if (problems.length > 0) return { ok: false, message: `Product saved, but: ${problems.join(" ")}` };
  return { ok: true, message: values.is_active ? "Product saved. It is live on the store." : "Product saved. It is hidden from the store." };
}

export async function deleteProductImage(imageId: number): Promise<void> {
  const { supabase, role } = await getStaff();
  if (!role || !Number.isInteger(imageId)) return;
  const { data: image } = await supabase.from("product_images").select("path").eq("id", imageId).maybeSingle();
  if (!image) return;
  await supabase.from("product_images").delete().eq("id", imageId);
  const files = storagePaths([image.path]);
  if (files.length) await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove(files);
  updateTag(CATALOG_TAG);
  refresh();
}

export async function deleteProduct(formData: FormData): Promise<void> {
  const { supabase, role } = await getStaff();
  const id = Number(formData.get("id"));
  if (!role || !Number.isInteger(id)) return;
  const { data: images } = await supabase.from("product_images").select("path").eq("product_id", id);
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) redirect(`/admin/products/${id}?error=delete`);
  const files = storagePaths((images ?? []).map((image) => image.path));
  if (files.length) await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove(files);
  updateTag(CATALOG_TAG);
  redirect("/admin/products?deleted=1");
}

/** Quick stock / on-sale change from the product list. */
export async function quickUpdateProduct(formData: FormData): Promise<void> {
  const { supabase, role } = await getStaff();
  const id = Number(formData.get("id"));
  if (!role || !Number.isInteger(id)) return;
  const patch: { stock?: number; is_active?: boolean } = {};
  if (formData.has("stock")) {
    const stock = Number(formData.get("stock"));
    if (Number.isInteger(stock) && stock >= 0 && stock <= 100000) patch.stock = stock;
  }
  if (formData.has("is_active")) patch.is_active = formData.get("is_active") === "true";
  if (Object.keys(patch).length === 0) return;
  await supabase.from("products").update(patch).eq("id", id);
  updateTag(CATALOG_TAG);
  refresh();
}

// ---------- categories ----------

export async function saveCategory(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, role } = await getStaff();
  if (!role) return NOT_ALLOWED;

  const parsed = categorySchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, message: "Check the fields marked below.", errors: fieldErrors(parsed.error) };
  const id = Number(formData.get("id")) || null;
  const values: { name: string; description: string | null; sort_order: number; is_active: boolean; image_path?: string } = {
    name: parsed.data.name,
    description: parsed.data.description || null,
    sort_order: parsed.data.sort_order,
    is_active: parsed.data.is_active,
  };

  const [file] = pickedFiles(formData, "image");
  let oldImage: string | null = null;
  if (file) {
    const result = await uploadImage(supabase, file, "categories");
    if ("error" in result) return { ok: false, message: result.error };
    values.image_path = result.path;
    if (id) {
      const { data } = await supabase.from("categories").select("image_path").eq("id", id).maybeSingle();
      oldImage = data?.image_path ?? null;
    }
  }

  const { error } = id
    ? await supabase.from("categories").update(values).eq("id", id)
    : await supabase.from("categories").insert({ ...values, slug: await uniqueSlug(supabase, "categories", values.name) });
  if (error) return { ok: false, message: "Could not save the category. Try again." };

  const stale = storagePaths([oldImage]);
  if (stale.length) await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove(stale);
  updateTag(CATALOG_TAG);
  refresh();
  return { ok: true, message: id ? "Category saved." : "Category added. It now shows in the store menu." };
}

export async function deleteCategory(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, role } = await getStaff();
  if (!role) return NOT_ALLOWED;
  const id = Number(formData.get("id"));
  if (!Number.isInteger(id)) return { ok: false, message: "Category not found." };

  const { count } = await supabase.from("products").select("id", { count: "exact", head: true }).eq("category_id", id);
  if ((count ?? 0) > 0) {
    return { ok: false, message: `This category still has ${count} ${count === 1 ? "product" : "products"}. Move or delete them first, or switch the category off.` };
  }
  const { data: category } = await supabase.from("categories").select("image_path").eq("id", id).maybeSingle();
  const { error } = await supabase.from("categories").delete().eq("id", id);
  if (error) return { ok: false, message: "Could not delete the category. Try again." };
  const files = storagePaths([category?.image_path ?? null]);
  if (files.length) await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove(files);
  updateTag(CATALOG_TAG);
  refresh();
  return { ok: true, message: "Category deleted." };
}

// ---------- home page shelves (collections) ----------

export async function saveCollection(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, role } = await getStaff();
  if (!role) return NOT_ALLOWED;

  const parsed = collectionSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, message: "Check the fields marked below.", errors: fieldErrors(parsed.error) };
  const id = Number(formData.get("id")) || null;
  const productIds = [...new Set(formData.getAll("product_ids").map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 24);

  let collectionId = id;
  if (id) {
    const { error } = await supabase.from("collections").update(parsed.data).eq("id", id);
    if (error) return { ok: false, message: "Could not save the shelf. Try again." };
  } else {
    const { data, error } = await supabase.from("collections").insert({ ...parsed.data, slug: await uniqueSlug(supabase, "collections", parsed.data.title) }).select("id").single();
    if (error) return { ok: false, message: "Could not save the shelf. Try again." };
    collectionId = data.id;
  }

  await supabase.from("collection_products").delete().eq("collection_id", collectionId!);
  if (productIds.length > 0) {
    const { error } = await supabase.from("collection_products").insert(productIds.map((productId, index) => ({ collection_id: collectionId!, product_id: productId, sort_order: index + 1 })));
    if (error) return { ok: false, message: "The shelf was saved but its products were not. Try again." };
  }
  updateTag(CATALOG_TAG);
  refresh();
  return { ok: true, message: "Shelf saved. The home page is updated." };
}

export async function deleteCollection(formData: FormData): Promise<void> {
  const { supabase, role } = await getStaff();
  const id = Number(formData.get("id"));
  if (!role || !Number.isInteger(id)) return;
  await supabase.from("collections").delete().eq("id", id);
  updateTag(CATALOG_TAG);
  refresh();
}

// ---------- orders ----------

const ORDER_STATUSES = ["pending", "confirmed", "packed", "shipped", "delivered", "cancelled"] as const;

export async function adminSetOrderStatus(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, role } = await getStaff();
  if (!role) return NOT_ALLOWED;
  const orderId = Number(formData.get("order_id"));
  const status = ORDER_STATUSES.find((s) => s === formData.get("status"));
  if (!Number.isInteger(orderId) || !status) return { ok: false, message: "Choose a status." };

  const { error } = await supabase.rpc("set_order_status", { p_order_id: orderId, p_status: status, p_note: String(formData.get("note") ?? "").slice(0, 500) });
  if (error) return { ok: false, message: error.code === "P0001" ? error.message : "Could not update the order. Try again." };
  if (status === "cancelled") updateTag(CATALOG_TAG);
  refresh();
  return { ok: true, message: "Order updated." };
}

export async function adminSetTracking(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, role } = await getStaff();
  if (!role) return NOT_ALLOWED;
  const orderId = Number(formData.get("order_id"));
  if (!Number.isInteger(orderId)) return { ok: false, message: "Order not found." };
  const { error } = await supabase.rpc("set_order_tracking", {
    p_order_id: orderId,
    p_courier: String(formData.get("courier") ?? ""),
    p_tracking_number: String(formData.get("tracking_number") ?? ""),
    p_tracking_url: String(formData.get("tracking_url") ?? ""),
  });
  if (error) return { ok: false, message: error.code === "P0001" ? error.message : "Could not save the courier details. Try again." };
  refresh();
  return { ok: true, message: "Courier details saved." };
}

// ---------- deleted orders (the bin) ----------
// "Delete" never destroys an order straight away. It moves a cancelled order into the bin,
// from where an admin can put it back. Emptying the bin is the only real deletion, and it
// needs the admin's password again. All of this is for admins only; the database enforces it too.

/** Moves one cancelled order into the bin. */
export async function trashOrder(formData: FormData): Promise<void> {
  const { supabase, role } = await getStaff();
  const id = Number(formData.get("order_id"));
  if (role !== "admin" || !Number.isInteger(id)) redirect("/admin/orders");
  const { data: moved, error } = await supabase.rpc("trash_orders", { p_order_id: id });
  if (error || !moved) redirect(`/admin/orders/${id}?error=delete`);
  redirect("/admin/orders/deleted?moved=1");
}

/** Moves every cancelled order into the bin. */
export async function trashCancelledOrders(): Promise<FormState> {
  const { supabase, role } = await getStaff();
  if (role !== "admin") return NOT_ALLOWED;
  const { data: moved, error } = await supabase.rpc("trash_orders", {});
  if (error) return { ok: false, message: "Could not move the orders. Try again." };
  refresh();
  const count = moved ?? 0;
  return {
    ok: true,
    message: count === 0 ? "There were no cancelled orders to move." : `Moved ${count} ${count === 1 ? "order" : "orders"} to Deleted orders. You can put them back from there.`,
  };
}

/** Takes an order back out of the bin. */
export async function restoreOrder(formData: FormData): Promise<void> {
  const { supabase, role } = await getStaff();
  const id = Number(formData.get("order_id"));
  if (role !== "admin" || !Number.isInteger(id)) return;
  await supabase.rpc("restore_order", { p_order_id: id });
  refresh();
}

/**
 * Removes orders in the bin for good: one order when order_id is given, otherwise the whole bin.
 * The admin has to type their password again, so an unlocked computer or a stray click is not enough.
 */
export async function purgeDeletedOrders(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, role } = await getStaff();
  if (role !== "admin") return NOT_ALLOWED;

  const password = String(formData.get("password") ?? "");
  if (!password) return { ok: false, errors: { password: "Enter your password to delete for good." } };

  const { data: claims } = await supabase.auth.getClaims();
  const email = typeof claims?.claims?.email === "string" ? claims.claims.email : null;
  if (!email) return { ok: false, message: "Your session ended. Sign in again." };

  // Check the password with a separate, throw-away sign-in so the current session is not touched.
  const checker = createPublicClient();
  const { error: wrong } = await checker.auth.signInWithPassword({ email, password });
  if (wrong) {
    const tooMany = wrong.message.toLowerCase().includes("rate") || wrong.status === 429;
    return { ok: false, errors: { password: tooMany ? "Too many tries. Wait a minute and try again." : "That password is not correct." } };
  }
  await checker.auth.signOut({ scope: "local" });

  const rawId = formData.get("order_id");
  const id = rawId === null || rawId === "" ? null : Number(rawId);
  if (id !== null && !Number.isInteger(id)) return { ok: false, message: "Order not found." };

  let request = supabase.from("orders").delete().not("deleted_at", "is", null);
  if (id !== null) request = request.eq("id", id);
  const { data, error } = await request.select("id");
  if (error) return { ok: false, message: "Could not delete. Try again." };
  refresh();
  const count = data?.length ?? 0;
  return { ok: true, message: count === 0 ? "Nothing was deleted." : `Deleted ${count} ${count === 1 ? "order" : "orders"} for good.` };
}

// ---------- messages from the Contact page ----------

export async function setMessageRead(formData: FormData): Promise<void> {
  const { supabase, role } = await getStaff();
  const id = Number(formData.get("id"));
  if (!role || !Number.isInteger(id)) return;
  await supabase.from("contact_messages").update({ is_read: formData.get("read") === "true" }).eq("id", id);
  refresh();
}

export async function deleteMessage(formData: FormData): Promise<void> {
  const { supabase, role } = await getStaff();
  const id = Number(formData.get("id"));
  if (!role || !Number.isInteger(id)) return;
  await supabase.from("contact_messages").delete().eq("id", id);
  refresh();
}

// ---------- settings and roles (admin only) ----------

export async function saveSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, role } = await getStaff();
  if (role !== "admin") return NOT_ALLOWED;

  const parsed = settingsSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, message: "Check the fields marked below.", errors: fieldErrors(parsed.error) };
  const v = parsed.data;
  const { error } = await supabase
    .from("store_settings")
    .update({
      store_name: v.store_name,
      tagline: v.tagline || null,
      hero_title: v.hero_title || null,
      hero_subtitle: v.hero_subtitle || null,
      support_phone: v.support_phone || null,
      support_email: v.support_email || null,
      seller_name: v.seller_name || null,
      seller_city: v.seller_city || null,
      shipping_fee: v.shipping_fee,
      free_shipping_min: v.free_shipping_min,
      cod_enabled: v.cod_enabled,
      online_payment_enabled: v.online_payment_enabled,
      payment_test_mode: v.payment_test_mode,
    })
    .eq("id", true);
  if (error) return { ok: false, message: "Could not save the settings. Try again." };
  updateTag(CATALOG_TAG);
  refresh();
  return { ok: true, message: "Settings saved. The store is updated." };
}

export async function setUserRole(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, role, userId } = await getStaff();
  if (role !== "admin") return NOT_ALLOWED;
  const targetId = String(formData.get("user_id") ?? "");
  const next = formData.get("role");
  if (!/^[0-9a-f-]{36}$/i.test(targetId)) return { ok: false, message: "Person not found." };
  if (targetId === userId) return { ok: false, message: "You cannot change your own role. Ask another admin." };

  const { error } =
    next === "admin" || next === "staff"
      ? await supabase.from("user_roles").upsert({ user_id: targetId, role: next }, { onConflict: "user_id" })
      : await supabase.from("user_roles").delete().eq("user_id", targetId);
  if (error) return { ok: false, message: "Could not change the role. Try again." };
  refresh();
  return { ok: true, message: "Role updated." };
}
