"use server";

import { randomUUID } from "node:crypto";
import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { getStaff, logAction, NOT_ALLOWED } from "@/lib/admin";
import { CATALOG_TAG } from "@/lib/catalog";
import { PRODUCT_IMAGES_BUCKET } from "@/lib/env";
import { slugify } from "@/lib/format";
import { currentPasswordProblem } from "@/lib/password-check";
import type { createClient } from "@/lib/supabase/server";
import {
  categorySchema,
  collectionSchema,
  couponSchema,
  fieldErrors,
  formToObject,
  productSchema,
  settingsSchema,
  type FormState,
} from "@/lib/validation";

type Supabase = Awaited<ReturnType<typeof createClient>>;

// The product form shrinks every photo in the browser to well under this before it is sent.
const MAX_IMAGE_BYTES = 1024 * 1024;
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
  if (file.size > MAX_IMAGE_BYTES) return { error: `"${file.name}" is larger than 1 MB. Choose it again in the form, which makes photos smaller for you.` };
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

  const row: {
    name: string;
    category_id: number;
    brand_id: number | null;
    size_label: string | null;
    description: string | null;
    highlights: string | null;
    specs: string | null;
    how_to_use: string | null;
    sku: string | null;
    barcode: string | null;
    mrp: number;
    price: number;
    stock: number;
    badge: string | null;
    is_featured: boolean;
    is_active: boolean;
    variant_of?: number | null;
  } = {
    name: values.name,
    category_id: values.category_id,
    brand_id: brandId,
    size_label: values.size_label || null,
    description: values.description || null,
    highlights: values.highlights || null,
    specs: values.specs || null,
    how_to_use: values.how_to_use || null,
    sku: values.sku || null,
    barcode: values.barcode || null,
    mrp: values.mrp,
    price: values.price,
    stock: values.stock,
    badge: values.badge || null,
    is_featured: values.is_featured,
    is_active: values.is_active,
  };
  // The choice is switched off on a main product that has sizes linked to it; then leave it as it is.
  if (formData.has("variant_of")) row.variant_of = values.variant_of ?? null;
  const saveError = (error: { code?: string; message: string }): FormState =>
    error.code === "P0001"
      ? { ok: false, message: error.message, errors: { variant_of: error.message } }
      : { ok: false, message: error.code === "23505" ? "Another product already uses this product code (SKU)." : "Could not save the product. Try again." };

  let productId = id;
  if (id) {
    const { data: updated, error } = await supabase.from("products").update(row).eq("id", id).is("deleted_at", null).select("id");
    if (error) return saveError(error);
    if (!updated?.length) return { ok: false, message: "This product is in the Recycle Bin. Restore it before editing." };
  } else {
    const slug = await uniqueSlug(supabase, "products", [values.name, values.size_label].filter(Boolean).join(" "));
    const { data, error } = await supabase.from("products").insert({ ...row, slug }).select("id").single();
    if (error) return saveError(error);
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

  await logAction(supabase, id ? "updated" : "created", "product", productId, [values.name, values.size_label].filter(Boolean).join(", "));
  updateTag(CATALOG_TAG);
  // A new product opens its edit page; say so there if a photo did not upload, so it is never lost silently.
  if (!id) redirect(`/admin/products/${productId}?saved=1${problems.length ? "&photos=failed" : ""}`);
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

/** Quick stock / on-sale change from the product list. */
export async function quickUpdateProduct(formData: FormData): Promise<void> {
  const { supabase, role } = await getStaff();
  const id = Number(formData.get("id"));
  if (!role || !Number.isInteger(id)) return;
  const patch: { stock?: number; is_active?: boolean } = {};
  if (formData.has("stock")) {
    const rawStock = String(formData.get("stock") ?? "").trim();
    if (rawStock !== "") {
      const stock = Number(rawStock);
      if (Number.isInteger(stock) && stock >= 0 && stock <= 100000) patch.stock = stock;
    }
  }
  if (formData.has("is_active")) patch.is_active = formData.get("is_active") === "true";
  if (Object.keys(patch).length === 0) return;
  const { data: updated, error } = await supabase.from("products").update(patch).eq("id", id).is("deleted_at", null).select("id");
  if (error || !updated?.length) return;
  await logAction(supabase, "updated", "product", id, Object.entries(patch).map(([k, v]) => `${k === "is_active" ? "on sale" : k}: ${v}`).join(", "));
  updateTag(CATALOG_TAG);
  refresh();
}

/** Inventory: add stock that has arrived to what is already there. */
export async function addStock(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, role } = await getStaff();
  if (!role) return NOT_ALLOWED;
  const id = Number(formData.get("id"));
  const amount = Number(formData.get("amount"));
  if (!Number.isInteger(id)) return { ok: false, message: "Product not found." };
  if (!Number.isInteger(amount) || amount < 1 || amount > 100000) return { ok: false, message: "Enter how many arrived, from 1." };
  const { data: stock, error } = await supabase.rpc("add_stock", { p_product_id: id, p_amount: amount });
  if (error) return { ok: false, message: error.code === "P0001" ? error.message : "Could not add the stock. Try again." };
  updateTag(CATALOG_TAG);
  refresh();
  return { ok: true, message: `Added ${amount}. Stock is now ${stock}.` };
}

// ---------- many products at once (Products page) ----------

const BULK_LIMIT = 100;
const productsWord = (n: number) => `${n} ${n === 1 ? "product" : "products"}`;

/**
 * Applies one change to every ticked product: put on sale, hide, set stock, move to a category,
 * or delete (admin: to the Recycle Bin; staff: a request with a reason, as for a single product).
 */
export async function bulkProducts(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, role } = await getStaff();
  if (!role) return NOT_ALLOWED;

  const ids = [...new Set(formData.getAll("ids").map(Number))].filter((n) => Number.isInteger(n) && n > 0);
  if (ids.length === 0) return { ok: false, message: "Tick at least one product first." };
  if (ids.length > BULK_LIMIT) return { ok: false, message: `You can change up to ${BULK_LIMIT} products at once.` };
  const action = String(formData.get("bulk_action") ?? "");
  const n = productsWord(ids.length);

  const { data: named } = await supabase.from("products").select("name, size_label").in("id", ids);
  const names = (named ?? []).map((p) => [p.name, p.size_label].filter(Boolean).join(", ")).join("; ").slice(0, 400);
  const failed: FormState = { ok: false, message: "Could not change the products. Try again." };

  let message: string;
  if (action === "show" || action === "hide") {
    const { error } = await supabase.from("products").update({ is_active: action === "show" }).in("id", ids).is("deleted_at", null);
    if (error) return failed;
    message = action === "show" ? `${n} put on sale.` : `${n} hidden from the store.`;
    await logAction(supabase, "updated", "product", null, `${action === "show" ? "Put on sale" : "Hid"} ${n}: ${names}`);
  } else if (action === "stock") {
    const stock = Number(formData.get("bulk_stock"));
    if (!Number.isInteger(stock) || stock < 0 || stock > 100000) {
      return { ok: false, message: "Enter the new stock as a whole number from 0.", errors: { bulk_stock: "Enter a whole number from 0." } };
    }
    const { error } = await supabase.from("products").update({ stock }).in("id", ids).is("deleted_at", null);
    if (error) return failed;
    message = `Stock set to ${stock} for ${n}.`;
    await logAction(supabase, "updated", "product", null, `Stock set to ${stock} for ${n}: ${names}`);
  } else if (action === "category") {
    const categoryId = Number(formData.get("bulk_category"));
    const { data: category } = Number.isInteger(categoryId)
      ? await supabase.from("categories").select("name").eq("id", categoryId).is("deleted_at", null).maybeSingle()
      : { data: null };
    if (!category) return { ok: false, message: "Choose the category to move them to.", errors: { bulk_category: "Choose a category." } };
    const { error } = await supabase.from("products").update({ category_id: categoryId }).in("id", ids).is("deleted_at", null);
    if (error) return failed;
    // Other sizes always share their main product's category (database rule), so they follow it.
    message = `${n} moved to ${category.name}. Other sizes of a product always stay with its main size.`;
    await logAction(supabase, "updated", "product", null, `Moved ${n} to ${category.name}: ${names}`);
  } else if (action === "delete") {
    const reason = String(formData.get("bulk_reason") ?? "").trim().slice(0, 500);
    if (role !== "admin" && reason.length < 3) return { ok: false, message: "Tell the admin why these should be deleted.", errors: { bulk_reason: "Tell the admin why these should be deleted." } };
    let done = 0;
    const problems = new Set<string>();
    for (const id of ids) {
      const { error } = await supabase.rpc("request_deletion", { p_entity: "product", p_id: id, p_reason: reason });
      if (error) problems.add(customerFacing(error, "Some could not be changed."));
      else done += 1;
    }
    if (done === 0) {
      return { ok: false, message: problems.size > 0 ? [...problems].join(" ") : "No products could be changed." };
    }
    message =
      role === "admin"
        ? `${productsWord(done)} moved to the Recycle Bin.`
        : `Deletion requested for ${productsWord(done)}. They are hidden until an admin decides.`;
    if (problems.size > 0) message += ` ${productsWord(ids.length - done)} skipped: ${[...problems].join(" ")}`;
  } else {
    return { ok: false, message: "Choose what to do with the ticked products.", errors: { bulk_action: "Choose an action." } };
  }

  updateTag(CATALOG_TAG);
  refresh();
  return { ok: true, message };
}

// ---------- categories ----------

export async function saveCategory(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, role } = await getStaff();
  if (!role) return NOT_ALLOWED;

  const parsed = categorySchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, message: "Check the fields marked below.", errors: fieldErrors(parsed.error) };
  const id = Number(formData.get("id")) || null;
  const values: { name: string; description: string | null; sort_order: number; is_active: boolean; parent_id?: number | null; image_path?: string } = {
    name: parsed.data.name,
    description: parsed.data.description || null,
    sort_order: parsed.data.sort_order,
    is_active: parsed.data.is_active,
  };
  // A disabled "Place under" (category with its own subcategories) is not sent, so leave it as it is.
  if (formData.has("parent_id")) values.parent_id = parsed.data.parent_id ?? null;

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
  if (error) {
    if (error.code === "P0001") return { ok: false, message: error.message, errors: { parent_id: error.message } };
    return { ok: false, message: "Could not save the category. Try again." };
  }

  const stale = storagePaths([oldImage]);
  if (stale.length) await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove(stale);
  updateTag(CATALOG_TAG);
  refresh();
  await logAction(supabase, id ? "updated" : "created", "category", id, values.name);
  const visibility = values.is_active ? "It now shows in the store menu." : "It is hidden from the store.";
  return { ok: true, message: id ? `Category saved. ${visibility}` : `Category added. ${visibility}` };
}

// ---------- coupons (admin only) ----------

/** Dates are picked as days in India; a coupon runs from the start of its first day to the end of its last. */
const istDayStart = (day: string) => (day ? `${day}T00:00:00+05:30` : null);
const istDayEnd = (day: string) => (day ? `${day}T23:59:59+05:30` : null);

export async function saveCoupon(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, role } = await getStaff();
  if (role !== "admin") return NOT_ALLOWED;

  const parsed = couponSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { ok: false, message: "Check the fields marked below.", errors: fieldErrors(parsed.error) };
  const v = parsed.data;
  const id = Number(formData.get("id")) || null;
  const row = {
    code: v.code,
    description: v.description || null,
    kind: v.kind,
    value: v.value,
    min_order: v.min_order,
    max_discount: v.kind === "percent" ? (v.max_discount ?? null) : null,
    starts_at: istDayStart(v.starts_on),
    ends_at: istDayEnd(v.ends_on),
    usage_limit: v.usage_limit ?? null,
    per_customer_limit: v.per_customer_limit,
    is_active: v.is_active,
    updated_at: new Date().toISOString(),
  };
  const { error } = id ? await supabase.from("coupons").update(row).eq("id", id) : await supabase.from("coupons").insert(row);
  if (error) {
    if (error.code === "23505") return { ok: false, message: "Another coupon already uses this code.", errors: { code: "Another coupon already uses this code." } };
    return { ok: false, message: "Could not save the coupon. Try again." };
  }
  refresh();
  await logAction(supabase, id ? "updated" : "created", "coupon", id, v.code);
  const couponStatus = v.is_active ? "Customers can use it at checkout." : "It is switched off for now.";
  return { ok: true, message: id ? `Coupon saved. ${couponStatus}` : `Coupon ${v.code} added. ${couponStatus}` };
}

// ---------- deletion requests, approval and the recycle bin ----------
// Nothing here deletes in one step. Staff ask, an admin decides, deleted items wait in the
// Recycle Bin, and only an admin who types their password again can remove them for good.
// The database functions do the work and record who did what.

const ENTITIES = ["product", "category"] as const;
type Entity = (typeof ENTITIES)[number];
const entityOf = (value: FormDataEntryValue | null): Entity | null => ENTITIES.find((e) => e === value) ?? null;
const customerFacing = (error: { code?: string; message: string }, fallback: string) => (error.code === "P0001" ? error.message : fallback);

/** Staff: ask for a product or category to be deleted (it is hidden meanwhile). Admin: move it straight to the Recycle Bin. */
export async function requestDeletion(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, role } = await getStaff();
  if (!role) return NOT_ALLOWED;
  const entity = entityOf(formData.get("entity"));
  const id = Number(formData.get("id"));
  if (!entity || !Number.isInteger(id)) return { ok: false, message: "Not found." };
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 500);
  if (role !== "admin" && reason.length < 3) return { ok: false, errors: { reason: "Tell the admin why this should be deleted." } };

  const { data: outcome, error } = await supabase.rpc("request_deletion", { p_entity: entity, p_id: id, p_reason: reason });
  if (error) return { ok: false, message: customerFacing(error, "Could not send the request. Try again.") };
  updateTag(CATALOG_TAG);
  refresh();
  return {
    ok: true,
    message:
      outcome === "binned"
        ? "Moved to the Recycle Bin. You can restore it from there."
        : "Request sent. It is hidden from the store until an admin approves or rejects it.",
  };
}

/** Admin: approve (to the Recycle Bin) or reject (shown again) a pending request. */
export async function decideDeletion(formData: FormData): Promise<void> {
  const { supabase, role } = await getStaff();
  const id = Number(formData.get("request_id"));
  if (role !== "admin" || !Number.isInteger(id)) return;
  const { error } = await supabase.rpc("decide_deletion", { p_request_id: id, p_approve: formData.get("decision") === "approve", p_note: String(formData.get("note") ?? "") });
  if (error) return;
  updateTag(CATALOG_TAG);
  refresh();
}

/** Admin: take a product or category out of the Recycle Bin. It comes back hidden. */
export async function restoreFromBin(formData: FormData): Promise<void> {
  const { supabase, role } = await getStaff();
  const entity = entityOf(formData.get("entity"));
  const id = Number(formData.get("id"));
  if (role !== "admin" || !entity || !Number.isInteger(id)) return;
  const { error } = await supabase.rpc("restore_from_bin", { p_entity: entity, p_id: id });
  if (error) return;
  updateTag(CATALOG_TAG);
  refresh();
}

/** Checks the signed-in admin's password with a separate throw-away sign-in, so the session is not touched. */
async function passwordProblem(supabase: Supabase, password: string): Promise<string | null> {
  if (!password) return "Enter your password to delete for good.";
  const { data: claims } = await supabase.auth.getClaims();
  const email = typeof claims?.claims?.email === "string" ? claims.claims.email : null;
  if (!email) return "Your session ended. Sign in again.";
  // Wrong answers are counted: after five, the next tries have to wait.
  return currentPasswordProblem(supabase, email, password, "That password is not correct.");
}

/** Admin: remove a product or category in the Recycle Bin for good, after typing the password again. */
export async function purgeFromBin(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, role } = await getStaff();
  if (role !== "admin") return NOT_ALLOWED;
  const entity = entityOf(formData.get("entity"));
  const id = Number(formData.get("id"));
  if (!entity || !Number.isInteger(id)) return { ok: false, message: "Not found." };
  const problem = await passwordProblem(supabase, String(formData.get("password") ?? ""));
  if (problem) return { ok: false, errors: { password: problem } };

  if (entity === "product") {
    const { data: images } = await supabase.from("product_images").select("path").eq("product_id", id);
    const { data, error } = await supabase.from("products").delete().eq("id", id).not("deleted_at", "is", null).select("name");
    if (error || !data?.length) return { ok: false, message: "Could not delete. It may have been restored already." };
    const files = storagePaths((images ?? []).map((image) => image.path));
    if (files.length) await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove(files);
    await logAction(supabase, "deleted_forever", "product", id, data[0].name);
  } else {
    const { data: category } = await supabase.from("categories").select("image_path").eq("id", id).maybeSingle();
    const { data, error } = await supabase.from("categories").delete().eq("id", id).not("deleted_at", "is", null).select("name");
    if (error?.code === "23503") return { ok: false, message: "Products in the Recycle Bin still belong to this category. Delete them for good first." };
    if (error || !data?.length) return { ok: false, message: "Could not delete. It may have been restored already." };
    const files = storagePaths([category?.image_path ?? null]);
    if (files.length) await supabase.storage.from(PRODUCT_IMAGES_BUCKET).remove(files);
    await logAction(supabase, "deleted_forever", "category", id, data[0].name);
  }
  refresh();
  return { ok: true, message: "Deleted for good." };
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

  const { data: previousRows } = id
    ? await supabase.from("collection_products").select("collection_id, product_id, sort_order").eq("collection_id", collectionId!)
    : { data: [] };

  const { error: deleteError } = await supabase.from("collection_products").delete().eq("collection_id", collectionId!);
  if (deleteError) return { ok: false, message: "Could not update the products on this shelf. Try again." };
  if (productIds.length > 0) {
    const { error } = await supabase.from("collection_products").insert(productIds.map((productId, index) => ({ collection_id: collectionId!, product_id: productId, sort_order: index + 1 })));
    if (error) {
      // Restore the previous shelf items so a failed insert never leaves the shelf empty.
      if (previousRows?.length) await supabase.from("collection_products").insert(previousRows);
      return { ok: false, message: "The shelf was saved but its products were not. Try again." };
    }
  }
  updateTag(CATALOG_TAG);
  refresh();
  await logAction(supabase, id ? "updated" : "created", "home shelf", collectionId, parsed.data.title);
  return { ok: true, message: "Shelf saved. The home page is updated." };
}

export async function deleteCollection(formData: FormData): Promise<void> {
  const { supabase, role } = await getStaff();
  const id = Number(formData.get("id"));
  if (!role || !Number.isInteger(id)) return;
  const { error } = await supabase.from("collections").delete().eq("id", id);
  if (error) return;
  await logAction(supabase, "deleted", "home shelf", id, "home page shelf");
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
  await logAction(supabase, "status_changed", "order", orderId, `to ${status}`);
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
  await logAction(supabase, "tracking_saved", "order", orderId, String(formData.get("courier") ?? ""));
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
  await logAction(supabase, "moved_to_bin", "order", id, "cancelled order");
  redirect("/admin/orders/deleted?moved=1");
}

/** Moves every cancelled order into the bin. */
export async function trashCancelledOrders(): Promise<FormState> {
  const { supabase, role } = await getStaff();
  if (role !== "admin") return NOT_ALLOWED;
  const { data: moved, error } = await supabase.rpc("trash_orders", {});
  if (error) return { ok: false, message: "Could not move the orders. Try again." };
  await logAction(supabase, "moved_to_bin", "order", null, `${moved ?? 0} cancelled orders`);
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
  const { error } = await supabase.rpc("restore_order", { p_order_id: id });
  if (error) return;
  await logAction(supabase, "restored", "order", id, "from Deleted orders");
  refresh();
}

/**
 * Removes orders in the bin for good: one order when order_id is given, otherwise the whole bin.
 * The admin has to type their password again, so an unlocked computer or a stray click is not enough.
 */
export async function purgeDeletedOrders(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, role } = await getStaff();
  if (role !== "admin") return NOT_ALLOWED;

  const problem = await passwordProblem(supabase, String(formData.get("password") ?? ""));
  if (problem) return { ok: false, errors: { password: problem } };

  const rawId = formData.get("order_id");
  const id = rawId === null || rawId === "" ? null : Number(rawId);
  if (id !== null && !Number.isInteger(id)) return { ok: false, message: "Order not found." };

  let request = supabase.from("orders").delete().not("deleted_at", "is", null);
  if (id !== null) request = request.eq("id", id);
  const { data, error } = await request.select("id");
  if (error) return { ok: false, message: "Could not delete. Try again." };
  await logAction(supabase, "deleted_forever", "order", id, id === null ? `${data?.length ?? 0} orders from Deleted orders` : "order");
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
  await logAction(supabase, "deleted", "message", id, "contact message");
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
      announcement: v.announcement || null,
      announcement_link: v.announcement && v.announcement_link ? v.announcement_link : null,
      shipping_fee: v.shipping_fee,
      free_shipping_min: v.free_shipping_min,
      low_stock_threshold: v.low_stock_threshold,
      cod_enabled: v.cod_enabled,
      online_payment_enabled: v.online_payment_enabled,
      payment_test_mode: v.payment_test_mode,
    })
    .eq("id", true);
  if (error) return { ok: false, message: "Could not save the settings. Try again." };
  updateTag(CATALOG_TAG);
  refresh();
  await logAction(supabase, "updated", "settings", null, "store settings");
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
  await logAction(supabase, "role_changed", "user", targetId, `to ${next === "admin" || next === "staff" ? next : "customer"}`);
  return { ok: true, message: "Role updated." };
}
