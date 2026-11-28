import { z } from "zod";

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
  .pipe(z.string().regex(/^[6-9]\d{9}$/, "Enter a 10-digit mobile number."));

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
