import { describe, expect, it } from "vitest";
import {
  addressSchema,
  categorySchema,
  contactSchema,
  couponSchema,
  fieldErrors,
  formToObject,
  productSchema,
  profileSchema,
  settingsSchema,
} from "./validation";

const address = {
  full_name: "Test Customer",
  phone: "9876543210",
  line1: "12 Sample Building",
  city: "Mumbai",
  state: "Maharashtra",
  pincode: "400001",
};

describe("addressSchema", () => {
  it("accepts a normal Indian address", () => {
    const result = addressSchema.safeParse(address);
    expect(result.success).toBe(true);
    expect(result.data?.line2).toBe("");
  });

  it("cleans up the phone number: spaces, dashes, +91, 91 and a leading 0", () => {
    for (const phone of ["98765 43210", "98765-43210", "+919876543210", "919876543210", "09876543210"]) {
      expect(addressSchema.parse({ ...address, phone }).phone, phone).toBe("9876543210");
    }
  });

  it("rejects wrong phone numbers, PIN codes and states", () => {
    expect(addressSchema.safeParse({ ...address, phone: "12345" }).success).toBe(false);
    expect(addressSchema.safeParse({ ...address, phone: "5876543210" }).success).toBe(false);
    expect(addressSchema.safeParse({ ...address, pincode: "012345" }).success).toBe(false);
    expect(addressSchema.safeParse({ ...address, pincode: "4000" }).success).toBe(false);
    expect(addressSchema.safeParse({ ...address, state: "Atlantis" }).success).toBe(false);
  });
});

describe("profileSchema", () => {
  it("lets the phone number be empty", () => {
    expect(profileSchema.safeParse({ full_name: "Test Customer", phone: "" }).success).toBe(true);
    expect(profileSchema.safeParse({ full_name: "T", phone: "" }).success).toBe(false);
  });
});

describe("contactSchema", () => {
  it("needs a topic from the list and a message", () => {
    const message = { name: "Test", phone: "9876543210", topic: "Order help", message: "Where is my order?" };
    expect(contactSchema.safeParse(message).success).toBe(true);
    expect(contactSchema.safeParse({ ...message, topic: "Something else" }).success).toBe(false);
    expect(contactSchema.safeParse({ ...message, message: "Hi" }).success).toBe(false);
  });
});

const product = {
  name: "Dish Wash Gel",
  category_id: "3",
  mrp: "120",
  price: "99.999",
  stock: "25",
  is_featured: "on",
};

describe("productSchema", () => {
  it("turns form text into numbers and switches", () => {
    const parsed = productSchema.parse(product);
    expect(parsed.category_id).toBe(3);
    expect(parsed.mrp).toBe(120);
    expect(parsed.price).toBe(100); // rounded to paise
    expect(parsed.stock).toBe(25);
    expect(parsed.is_featured).toBe(true);
    expect(parsed.is_active).toBe(false); // an unticked checkbox is simply missing from the form
    expect(parsed.brand).toBe("");
  });

  it("does not allow a selling price above MRP", () => {
    const result = productSchema.safeParse({ ...product, price: "150" });
    expect(result.success).toBe(false);
    expect(fieldErrors(result.error!)).toEqual({ price: "Selling price cannot be more than MRP." });
  });

  it("rejects zero prices, negative stock and half units", () => {
    expect(productSchema.safeParse({ ...product, mrp: "0" }).success).toBe(false);
    expect(productSchema.safeParse({ ...product, stock: "-1" }).success).toBe(false);
    expect(productSchema.safeParse({ ...product, stock: "2.5" }).success).toBe(false);
    expect(productSchema.safeParse({ ...product, category_id: "" }).success).toBe(false);
  });

  it("treats an empty 'size of' choice as a main product", () => {
    expect(productSchema.parse({ ...product, variant_of: "" }).variant_of).toBeUndefined();
    expect(productSchema.parse({ ...product, variant_of: "7" }).variant_of).toBe(7);
  });
});

describe("categorySchema", () => {
  it("defaults the sort order and reads the parent", () => {
    const parsed = categorySchema.parse({ name: "Cleaning", parent_id: "" });
    expect(parsed.sort_order).toBe(0);
    expect(parsed.parent_id).toBeUndefined();
    expect(categorySchema.parse({ name: "Floor", parent_id: "1" }).parent_id).toBe(1);
  });
});

const coupon = { code: " save10 ", kind: "percent", value: "10" };

describe("couponSchema", () => {
  it("upper-cases the code and fills in defaults", () => {
    const parsed = couponSchema.parse(coupon);
    expect(parsed.code).toBe("SAVE10");
    expect(parsed.min_order).toBe(0);
    expect(parsed.per_customer_limit).toBe(1);
    expect(parsed.max_discount).toBeUndefined();
    expect(parsed.usage_limit).toBeUndefined();
  });

  it("caps a percentage discount at 90%, but not a flat one", () => {
    expect(couponSchema.safeParse({ ...coupon, value: "95" }).success).toBe(false);
    expect(couponSchema.safeParse({ ...coupon, kind: "flat", value: "95" }).success).toBe(true);
  });

  it("needs the last day on or after the first day", () => {
    expect(couponSchema.safeParse({ ...coupon, starts_on: "2026-12-10", ends_on: "2026-12-01" }).success).toBe(false);
    expect(couponSchema.safeParse({ ...coupon, starts_on: "2026-12-01", ends_on: "2026-12-10" }).success).toBe(true);
  });

  it("rejects codes with spaces or symbols", () => {
    expect(couponSchema.safeParse({ ...coupon, code: "SAVE 10" }).success).toBe(false);
    expect(couponSchema.safeParse({ ...coupon, code: "A!" }).success).toBe(false);
  });
});

describe("settingsSchema", () => {
  const settings = { store_name: "Household Store", shipping_fee: "49", free_shipping_min: "499", low_stock_threshold: "5" };

  it("accepts a link to a page of this store only", () => {
    expect(settingsSchema.safeParse({ ...settings, announcement_link: "/shop?tag=offer" }).success).toBe(true);
    expect(settingsSchema.safeParse({ ...settings, announcement_link: "https://example.com" }).success).toBe(false);
    expect(settingsSchema.safeParse({ ...settings, announcement_link: "//other-site" }).success).toBe(false);
  });

  it("checks the support email", () => {
    expect(settingsSchema.safeParse({ ...settings, support_email: "help@example.com" }).success).toBe(true);
    expect(settingsSchema.safeParse({ ...settings, support_email: "not-an-email" }).success).toBe(false);
  });
});

describe("fieldErrors and formToObject", () => {
  it("keeps the first message for each field", () => {
    const result = addressSchema.safeParse({ ...address, full_name: "", pincode: "1" });
    expect(result.success).toBe(false);
    const errors = fieldErrors(result.error!);
    expect(Object.keys(errors).sort()).toEqual(["full_name", "pincode"]);
    expect(errors.pincode).toBe("Enter a 6-digit PIN code.");
  });

  it("copies text fields from a form and skips files", () => {
    const form = new FormData();
    form.set("name", "Dish Wash Gel");
    form.set("photo", new Blob(["x"]), "photo.png");
    expect(formToObject(form)).toEqual({ name: "Dish Wash Gel" });
  });
});
