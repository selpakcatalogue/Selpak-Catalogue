import { z } from "zod";
import { badSpecLine } from "@/lib/product-content";

/** What a form action returns to the page. */
export interface FormState {
  ok: boolean;
  message?: string;
  errors?: Record<string, string>;
}

export const INDIAN_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat", "Haryana",
  "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur",
  "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana",
  "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal", "Andaman and Nicobar Islands", "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry",
] as const;

const phone = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s-]/g, "").replace(/^(\+91|91|0)(?=\d{10}$)/, ""))
  .pipe(z.string().regex(/^[6-9]\d{9}$/, "Enter a 10-digit mobile number starting with 6, 7, 8 or 9."));

export const profileSchema = z.object({
  full_name: z.string().trim().min(2, "Enter your full name.").max(80, "Name is too long."),
  phone: phone.or(z.literal("")),
});

export const addressSchema = z.object({
  full_name: z.string().trim().min(2, "Enter the name of the person receiving the order.").max(80, "Name is too long."),
  phone,
  line1: z.string().trim().min(5, "Enter house number and street.").max(120, "Keep this under 120 characters."),
  line2: z.string().trim().max(120, "Keep this under 120 characters.").optional().default(""),
  city: z.string().trim().min(2, "Enter the city.").max(60, "City name is too long."),
  state: z.enum(INDIAN_STATES, "Choose a state."),
  pincode: z.string().trim().regex(/^[1-9]\d{5}$/, "Enter a 6-digit PIN code."),
});

export const CONTACT_TOPICS = ["Order help", "Product question", "Return or refund", "Other"] as const;

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80, "Name is too long."),
  phone,
  topic: z.enum(CONTACT_TOPICS, "Choose a topic."),
  message: z.string().trim().min(5, "Tell us how we can help.").max(2000, "Keep the message under 2000 characters."),
});

// ---------- admin forms ----------

const money = (label: string) =>
  z.coerce
    .number({ error: `Enter the ${label} as a number.` })
    .positive(`${label[0].toUpperCase()}${label.slice(1)} must be more than 0.`)
    .max(999999, "That amount is too large.")
    .transform((value) => Math.round(value * 100) / 100);

const optionalText = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`).optional().default("");
/** Text typed over several lines. Browsers send line ends as two characters; count them as one, like the database does. */
const optionalLines = (max: number) =>
  z
    .string()
    .transform((value) => value.replace(/\r\n?/g, "\n").trim())
    .pipe(z.string().max(max, `Keep this under ${max} characters.`))
    .optional()
    .default("");
const checkbox = z.preprocess((value) => value === "on" || value === "true" || value === true, z.boolean());

export const productSchema = z
  .object({
    name: z.string().trim().min(2, "Enter the product name.").max(120, "Keep the name under 120 characters."),
    category_id: z.coerce.number({ error: "Choose a category." }).int().positive("Choose a category."),
    brand: optionalText(60),
    size_label: optionalText(60),
    description: optionalLines(2000),
    highlights: optionalLines(800),
    specs: optionalLines(1500).refine((value) => badSpecLine(value) === null, { message: "Write every line as Label: Value, for example Material: 2 ply paper." }),
    how_to_use: optionalLines(1000),
    sku: optionalText(40),
    barcode: optionalText(20),
    mrp: money("MRP"),
    price: money("selling price"),
    stock: z.coerce.number({ error: "Enter the stock as a whole number." }).int("Stock must be a whole number.").min(0, "Stock cannot be less than 0.").max(100000, "That stock number is too large."),
    badge: optionalText(24),
    is_featured: checkbox,
    is_active: checkbox,
    variant_of: z.coerce.number().int().positive().optional().or(z.literal("").transform(() => undefined)),
  })
  .refine((value) => value.price <= value.mrp, { path: ["price"], message: "Selling price cannot be more than MRP." });

export const categorySchema = z.object({
  name: z.string().trim().min(2, "Enter the category name.").max(60, "Keep the name under 60 characters."),
  description: optionalText(160),
  sort_order: z.coerce.number().int().min(0).max(9999).default(0),
  is_active: checkbox,
  parent_id: z.coerce.number().int().positive().optional().or(z.literal("").transform(() => undefined)),
});

const optionalWhole = (label: string) =>
  z.preprocess(
    (value) => (value === "" || value === undefined ? undefined : value),
    z.coerce.number({ error: `Enter ${label} as a whole number.` }).int(`Enter ${label} as a whole number.`).min(1, "Use 1 or more, or leave it empty.").max(1_000_000).optional(),
  );
const optionalAmount = z.preprocess(
  (value) => (value === "" || value === undefined ? undefined : value),
  z.coerce.number({ error: "Enter an amount in rupees." }).positive("Use an amount above 0, or leave it empty.").max(999999).optional(),
);
const optionalDate = z
  .string()
  .trim()
  .refine((value) => value === "" || /^\d{4}-\d{2}-\d{2}$/.test(value), "Pick a date.")
  .optional()
  .default("");

export const couponSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{3,20}$/, "Use 3 to 20 letters or numbers, no spaces (for example SAVE10)."),
    description: optionalText(120),
    kind: z.enum(["percent", "flat"], { error: "Choose the kind of discount." }),
    value: z.coerce.number({ error: "Enter the discount as a number." }).positive("The discount must be more than 0.").max(99999, "That discount is too large."),
    min_order: z.coerce.number({ error: "Enter an amount in rupees." }).min(0, "This cannot be less than 0.").max(999999).default(0),
    max_discount: optionalAmount,
    starts_on: optionalDate,
    ends_on: optionalDate,
    usage_limit: optionalWhole("the total number of uses"),
    per_customer_limit: z.coerce.number({ error: "Enter a whole number." }).int("Enter a whole number.").min(1, "Use 1 or more.").max(1000).default(1),
    is_active: checkbox,
  })
  .refine((v) => v.kind !== "percent" || v.value <= 90, { path: ["value"], message: "A percentage discount can be at most 90%." })
  .refine((v) => !v.starts_on || !v.ends_on || v.ends_on >= v.starts_on, { path: ["ends_on"], message: "The last day must be on or after the first day." });

export const collectionSchema = z.object({
  title: z.string().trim().min(2, "Enter a title.").max(60, "Keep the title under 60 characters."),
  sort_order: z.coerce.number().int().min(0).max(9999).default(0),
  show_on_home: checkbox,
  is_active: checkbox,
});

export const reviewSchema = z.object({
  product_id: z.coerce.number().int().positive(),
  rating: z.coerce.number({ error: "Choose a rating from 1 to 5 stars." }).int("Choose a rating from 1 to 5 stars.").min(1, "Choose a rating from 1 to 5 stars.").max(5, "Choose a rating from 1 to 5 stars."),
  body: optionalLines(1000),
});

const days = (label: string) =>
  z.coerce.number({ error: `Enter ${label} as a whole number of days.` }).int(`Enter ${label} as a whole number of days.`).min(0, "This cannot be less than 0.").max(60, "Use 60 days or fewer.");
const optionalDays = z.preprocess(
  (value) => (value === "" || value === undefined ? undefined : value),
  z.coerce.number({ error: "Enter a whole number of days, or leave it empty." }).int("Enter a whole number of days, or leave it empty.").min(0, "This cannot be less than 0.").max(60, "Use 60 days or fewer.").optional(),
);

export const deliverySettingsSchema = z
  .object({
    delivery_mode: z.enum(["everywhere", "listed"], { error: "Choose where you deliver." }),
    delivery_days_min: days("the fastest delivery"),
    delivery_days_max: days("the slowest delivery"),
  })
  .refine((v) => v.delivery_days_min <= v.delivery_days_max, { path: ["delivery_days_max"], message: "The slowest delivery cannot be quicker than the fastest." });

export const deliveryAreaSchema = z
  .object({
    prefix: z.string().trim().regex(/^[1-9]\d{0,5}$/, "Enter a 6-digit PIN code, or its first digits (for example 400)."),
    label: optionalText(60),
    is_serviceable: z.enum(["yes", "no"], { error: "Choose whether you deliver there." }),
    days_min: optionalDays,
    days_max: optionalDays,
  })
  .refine((v) => v.days_min === undefined || v.days_max === undefined || v.days_min <= v.days_max, { path: ["days_max"], message: "The slowest delivery cannot be quicker than the fastest." });

export const settingsSchema = z.object({
  store_name: z.string().trim().min(2, "Enter the store name.").max(60, "Keep the name under 60 characters."),
  tagline: optionalText(120),
  hero_title: optionalText(80),
  hero_subtitle: optionalText(200),
  support_phone: optionalText(20),
  support_email: z.email("Enter a valid email address.").or(z.literal("")).default(""),
  seller_name: optionalText(80),
  seller_city: optionalText(60),
  announcement: optionalText(140),
  announcement_link: z
    .string()
    .trim()
    .max(200, "Keep the link under 200 characters.")
    .refine(
      (value) => value === "" || (value.startsWith("/") && !value.startsWith("//") && /^\/[A-Za-z0-9/_?=&.-]*$/.test(value)),
      "Use a page of this store, starting with /, for example /shop.",
    )
    .default(""),
  shipping_fee: z.coerce.number({ error: "Enter the delivery charge as a number." }).min(0, "Delivery charge cannot be less than 0.").max(9999, "That amount is too large."),
  free_shipping_min: z.coerce.number({ error: "Enter the amount as a number." }).min(0, "This cannot be less than 0.").max(999999, "That amount is too large."),
  low_stock_threshold: z.coerce
    .number({ error: "Enter a whole number." })
    .int("Enter a whole number.")
    .min(0, "This cannot be less than 0.")
    .max(10000, "That number is too large."),
  cod_enabled: checkbox,
  online_payment_enabled: checkbox,
  payment_test_mode: checkbox,
});

/** Turns zod's issue list into { field: message } for showing next to inputs. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!errors[key]) errors[key] = issue.message;
  }
  return errors;
}

export function formToObject(formData: FormData): Record<string, string> {
  const result: Record<string, string> = {};
  formData.forEach((value, key) => {
    if (typeof value === "string") result[key] = value;
  });
  return result;
}
