"use client";

import { useActionState, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { deleteProductImage, saveProduct } from "@/lib/actions/admin";
import { setMainProductImage } from "@/lib/actions/admin-photos";
import { discountPercent, imageUrl } from "@/lib/format";
import type { FormState } from "@/lib/validation";
import { DeletionControl } from "./deletion";
import { PhotoPicker } from "./photo-picker";
import { Field, FormMessage, inputClass, quietButton, SubmitButton, Toggle } from "./ui";

export interface ProductFormValues {
  id?: number;
  name: string;
  category_id: number | null;
  brand: string;
  size_label: string;
  description: string;
  /** Key points, one per line. */
  highlights: string;
  /** Extra details, one "Label: Value" per line. */
  specs: string;
  how_to_use: string;
  sku: string;
  barcode: string;
  mrp: number | null;
  price: number | null;
  stock: number;
  badge: string;
  is_featured: boolean;
  is_active: boolean;
  /** The main product this one is another size of. */
  variant_of: number | null;
  images: { id: number; path: string }[];
}

const initial: FormState = { ok: false };
const MAX_PHOTOS = 6;
// Six prepared photos fit easily; this only guards against a browser that could not shrink them.
const MAX_UPLOAD_BYTES = 3.5 * 1024 * 1024;

export function ProductForm({
  product,
  categories,
  brands,
  mainProducts,
  otherSizes = 0,
  isAdmin = false,
  pendingSince = null,
}: {
  product: ProductFormValues;
  categories: { id: number; name: string }[];
  brands: string[];
  /** Products another size can be linked to (main products only). */
  mainProducts: { id: number; label: string }[];
  /** How many other sizes are linked to this product. */
  otherSizes?: number;
  isAdmin?: boolean;
  /** When a deletion request for this product is waiting, when it was sent. */
  pendingSince?: string | null;
}) {
  const [state, action, saving] = useActionState(saveProduct, initial);
  const [, startSaving] = useTransition();
  const [mrp, setMrp] = useState(product.mrp?.toString() ?? "");
  const [price, setPrice] = useState(product.price?.toString() ?? "");
  const off = discountPercent(Number(mrp), Number(price));
  const editing = Boolean(product.id);
  const [photos, setPhotos] = useState<File[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [reordering, startReorder] = useTransition();
  const photosTooHeavy = photos.reduce((sum, file) => sum + file.size, 0) > MAX_UPLOAD_BYTES;
  const room = MAX_PHOTOS - product.images.length;

  // Changes when a photo is saved or removed, so the "to be added" list starts empty again.
  const savedPhotos = product.images.map((image) => image.id).join("-");

  // The form is sent by hand, not as a form action: that way a mistake in one field does not
  // empty the others. The photos were prepared in the browser and join the form only here.
  const save = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    for (const photo of photos) formData.append("images", photo);
    startSaving(() => action(formData));
  };

  return (
    <div className="space-y-6">
      <form onSubmit={save} noValidate className="space-y-6">
        {product.id && <input type="hidden" name="id" value={product.id} />}

        <section className="grid gap-4 panel p-5 sm:grid-cols-2" aria-labelledby="basics-heading">
          <h2 id="basics-heading" className="text-lg font-bold sm:col-span-2">
            What is it?
          </h2>
          <Field name="name" label="Product name" state={state} defaultValue={product.name} required maxLength={120} className="sm:col-span-2" placeholder="Dish wash liquid" />
          <Field name="category_id" label="Category" state={state}>
            <select id="field-category_id" name="category_id" defaultValue={product.category_id ?? ""} required className={inputClass} aria-invalid={state.errors?.category_id ? true : undefined}>
              <option value="" disabled>
                Choose a category
              </option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </Field>
          <Field
            name="variant_of"
            label="Another size of"
            state={state}
            className="sm:col-span-2"
            hint={
              otherSizes > 0
                ? `This is the main product: ${otherSizes} other ${otherSizes === 1 ? "size is" : "sizes are"} linked to it, and shoppers choose between them on its page.`
                : "Optional. If this is the same product in another pack size, pick it here. The sizes then share one card in the store and one category."
            }
          >
            <select
              id="field-variant_of"
              name="variant_of"
              defaultValue={product.variant_of ?? ""}
              disabled={otherSizes > 0}
              className={inputClass}
              aria-describedby="field-variant_of-hint"
              aria-invalid={state.errors?.variant_of ? true : undefined}
            >
              <option value="">Nothing (its own product)</option>
              {mainProducts
                .filter((p) => p.id !== product.id)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
            </select>
          </Field>
          <Field name="brand" label="Brand" state={state} defaultValue={product.brand} list="brand-options" maxLength={60} hint="Pick one from the list or type a new brand." />
          <datalist id="brand-options">
            {brands.map((brand) => (
              <option key={brand} value={brand} />
            ))}
          </datalist>
          <Field name="size_label" label="Pack size" state={state} defaultValue={product.size_label} maxLength={60} placeholder="500 ml" hint="Shown next to the name, like 500 ml or 4 rolls." />
          <Field name="badge" label="Offer label" state={state} defaultValue={product.badge} maxLength={24} placeholder="New" hint="Optional. A short label on the photo, like New or 1 free." />
          <Field name="description" label="Description" state={state} className="sm:col-span-2" hint="Optional. What it is and why someone would buy it.">
            <textarea id="field-description" name="description" defaultValue={product.description} rows={4} maxLength={2000} className={`${inputClass} h-auto py-2`} />
          </Field>
        </section>

        <section className="grid gap-4 panel p-5" aria-labelledby="more-heading">
          <div>
            <h2 id="more-heading" className="text-lg font-bold">
              More about it
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              All optional. These fill the product page: key points beside the price, the details table, and how to use it.
              {product.variant_of ? " Left empty, this size shows what is written on its main product." : ""}
            </p>
          </div>
          <Field name="highlights" label="Key points" state={state} hint="One point per line, up to 6 short lines. For example: Soft 2 ply sheets.">
            <textarea
              id="field-highlights"
              name="highlights"
              defaultValue={product.highlights}
              rows={4}
              maxLength={800}
              placeholder={"Soft 2 ply sheets\nPack of 100 pulls\nGentle on skin"}
              aria-describedby="field-highlights-hint"
              aria-invalid={state.errors?.highlights ? true : undefined}
              className={`${inputClass} h-auto py-2`}
            />
          </Field>
          <Field name="specs" label="Details" state={state} hint="One detail per line, written as Label: Value. They are added to the Product details table.">
            <textarea
              id="field-specs"
              name="specs"
              defaultValue={product.specs}
              rows={4}
              maxLength={1500}
              placeholder={"Material: Virgin pulp\nPly: 2\nCountry of origin: India"}
              aria-describedby="field-specs-hint"
              aria-invalid={state.errors?.specs ? true : undefined}
              className={`${inputClass} h-auto py-2`}
            />
          </Field>
          <Field name="how_to_use" label="How to use" state={state} hint="A few lines on using or storing it.">
            <textarea
              id="field-how_to_use"
              name="how_to_use"
              defaultValue={product.how_to_use}
              rows={3}
              maxLength={1000}
              aria-describedby="field-how_to_use-hint"
              aria-invalid={state.errors?.how_to_use ? true : undefined}
              className={`${inputClass} h-auto py-2`}
            />
          </Field>
        </section>

        <section className="grid gap-4 panel p-5 sm:grid-cols-3" aria-labelledby="price-heading">
          <h2 id="price-heading" className="text-lg font-bold sm:col-span-3">
            Price and stock
          </h2>
          <Field name="mrp" label="MRP (₹)" state={state} type="number" inputMode="decimal" min={1} step="0.01" required value={mrp} onChange={(event) => setMrp(event.target.value)} hint="The printed maximum retail price." />
          <Field name="price" label="Selling price (₹)" state={state} type="number" inputMode="decimal" min={1} step="0.01" required value={price} onChange={(event) => setPrice(event.target.value)} hint={off > 0 ? `Customers see ${off}% off.` : "Same as MRP means no discount."} />
          <Field name="stock" label="Stock" state={state} type="number" inputMode="numeric" min={0} step={1} required defaultValue={product.stock} hint="How many you can sell. 0 shows Out of stock." />
          <Field name="sku" label="Product code (SKU)" state={state} defaultValue={product.sku} maxLength={40} hint="Optional. Your own code." />
          <Field name="barcode" label="Barcode" state={state} defaultValue={product.barcode} maxLength={20} inputMode="numeric" hint="Optional." />
        </section>

        <section className="space-y-4 panel p-5" aria-labelledby="photos-heading">
          <h2 id="photos-heading" className="text-lg font-bold">
            Photos
          </h2>
          {product.images.length > 0 && (
            <ul className="flex flex-wrap gap-3">
              {product.images.map((image, index) => (
                <li key={image.id} className="rounded-md border p-2 text-center">
                  <Image src={imageUrl(image.path)} alt={`Photo ${index + 1}`} width={96} height={96} className="size-24 object-contain" />
                  {index === 0 ? (
                    <p className="mt-1 text-xs font-semibold text-success">Main photo</p>
                  ) : (
                    <button
                      type="button"
                      disabled={reordering}
                      onClick={() => startReorder(() => setMainProductImage(image.id))}
                      className="mt-1 block w-full text-xs font-semibold text-primary hover:underline disabled:opacity-60"
                    >
                      Make main<span className="sr-only">: photo {index + 1}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={reordering}
                    onClick={() => startReorder(() => deleteProductImage(image.id))}
                    className="mt-1 text-xs font-semibold text-destructive hover:underline disabled:opacity-60"
                  >
                    Remove<span className="sr-only"> photo {index + 1}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {room > 0 ? (
            <PhotoPicker
              key={savedPhotos}
              id="field-images"
              label={product.images.length > 0 ? "Add more photos" : "Add photos"}
              maxFiles={room}
              onChange={(files, busy) => {
                setPhotos(files);
                setPreparing(busy);
              }}
              hint={`You can add ${room === 1 ? "1 more photo" : `up to ${room} photos`} (6 per product), several at once. PNG, JPG or WebP, up to 15 MB each: every photo is cropped to the product and made small before it is saved. The first photo is the main one.`}
            />
          ) : (
            <p className="text-sm text-muted-foreground">This product has 6 photos, the most a product can have. Remove one to add another.</p>
          )}
          {photosTooHeavy && (
            <p role="alert" className="text-sm font-medium text-destructive">
              These photos are too heavy to save together. Remove one and add it after saving.
            </p>
          )}
        </section>

        <section className="space-y-4 panel p-5" aria-labelledby="visibility-heading">
          <h2 id="visibility-heading" className="text-lg font-bold">
            Visibility
          </h2>
          <Toggle name="is_active" label="On sale" hint="Switch off to hide the product from the store without deleting it." defaultChecked={product.is_active} />
          <Toggle name="is_featured" label="Show first" hint="Featured products come first in the product list." defaultChecked={product.is_featured} />
        </section>

        <FormMessage state={state} />

        <div className="flex flex-wrap items-center gap-3">
          <SubmitButton disabled={preparing || photosTooHeavy || saving}>{saving ? "Saving" : preparing ? "Preparing photos" : editing ? "Save changes" : "Add product"}</SubmitButton>
          <Link href="/admin/products" className={quietButton}>
            Back to products
          </Link>
        </div>
      </form>

      {editing && product.id && (
        <section className="panel p-5" aria-labelledby="delete-heading">
          <h2 id="delete-heading" className="mb-2 text-lg font-bold">
            Delete this product
          </h2>
          <p className="mb-3 text-sm text-muted-foreground">
            {isAdmin
              ? "The product moves to the Recycle Bin, where you can restore it or delete it for good. Past orders keep their record of it."
              : "An admin has to approve deletions. The product is hidden from the store while the request waits. To stop selling for a while, switch off On sale instead."}
          </p>
          <DeletionControl entity="product" id={product.id} label={[product.name, product.size_label].filter(Boolean).join(", ")} isAdmin={isAdmin} pendingSince={pendingSince} />
        </section>
      )}
    </div>
  );
}
