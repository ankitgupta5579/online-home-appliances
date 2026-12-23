import { z } from "zod";

export const indianPhoneRegex = /^[6-9]\d{9}$/;
export const indianPinRegex = /^[1-9]\d{5}$/;

/**
 * Normalize pasted/autofilled Indian mobile numbers (e.g., "+91 98201 45101",
 * "09820145101", or rapid alphanumeric input) into up to 10 digits without
 * losing trailing digits or stripping valid 10-digit numbers starting with 91.
 */
export function normalizeIndianPhone(value) {
  let digits = String(value ?? "").replace(/\D/g, "");
  while (
    digits.length > 10 &&
    (digits.startsWith("0") || digits.startsWith("91"))
  ) {
    digits = digits.startsWith("91") ? digits.slice(2) : digits.slice(1);
  }
  return digits.slice(0, 10);
}

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z
    .string()
    .min(1, "Password is required")
    .max(128, "Password is too long"),
});

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters")
      .max(80, "Full name cannot exceed 80 characters"),
    email: z.string().trim().email("Enter a valid email address"),
    phone: z
      .string()
      .trim()
      .transform((val) => normalizeIndianPhone(val))
      .refine(
        (val) => indianPhoneRegex.test(val),
        "Enter a valid 10-digit Indian mobile number"
      ),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password must be at most 128 characters")
      .refine((val) => val.trim().length >= 8, "Password cannot be only spaces"),
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password must be at most 128 characters")
      .refine((val) => val.trim().length >= 8, "Password cannot be only spaces"),
    confirmPassword: z.string().min(1, "Please confirm your new password"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const addressSchema = z.object({
  label: z
    .string()
    .trim()
    .min(2, "Label is required (e.g., Home, Office)")
    .max(40, "Label cannot exceed 40 characters"),
  fullName: z
    .string()
    .trim()
    .min(2, "Recipient name is required")
    .max(80, "Recipient name cannot exceed 80 characters"),
  phone: z
    .string()
    .trim()
    .transform((val) => normalizeIndianPhone(val))
    .refine(
      (val) => indianPhoneRegex.test(val),
      "Enter a valid 10-digit Indian mobile number"
    ),
  line1: z
    .string()
    .trim()
    .min(5, "Street address / flat details are required")
    .max(200, "Address line 1 cannot exceed 200 characters"),
  line2: z
    .string()
    .trim()
    .max(200, "Address line 2 cannot exceed 200 characters")
    .optional(),
  city: z
    .string()
    .trim()
    .min(2, "City is required")
    .max(60, "City cannot exceed 60 characters"),
  state: z
    .string()
    .trim()
    .min(2, "State is required")
    .max(60, "State cannot exceed 60 characters"),
  pincode: z
    .string()
    .trim()
    .regex(indianPinRegex, "Enter a valid 6-digit Indian PIN code"),
  isDefault: z.boolean().optional(),
});

export const reviewSchema = z.object({
  rating: z.coerce.number().min(1, "Select a rating").max(5),
  title: z.string().trim().min(3, "Add a short headline").max(100),
  comment: z
    .string()
    .trim()
    .min(10, "Please write at least 10 characters")
    .max(1000),
});

export const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Full name is required")
    .max(80, "Full name cannot exceed 80 characters"),
  phone: z
    .string()
    .trim()
    .transform((val) => (val === "" ? "" : normalizeIndianPhone(val)))
    .refine(
      (value) => value === "" || indianPhoneRegex.test(value),
      "Enter a valid 10-digit Indian mobile number"
    ),
});


const COUPON_CODE_REGEX = /^[A-Z0-9_-]{3,20}$/;

export function getTodayDateInputValue() {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}

function parseFiniteNumber(value) {
  if (value === "" || value === null || value === undefined) return NaN;
  return Number(value);
}

function parseOptionalNullableNumber(value) {
  if (value === "" || value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isNaN(parsed) ? NaN : parsed;
}

export function buildCouponSchema({ requireFutureExpiry = false } = {}) {
  return z
    .object({
      code: z
        .string()
        .trim()
        .transform((value) => value.toUpperCase())
        .refine(
          (value) => COUPON_CODE_REGEX.test(value),
          "Use 3–20 letters, numbers, hyphens, or underscores (no spaces)"
        ),

      description: z
        .string()
        .trim()
        .min(5, "Description must be at least 5 characters")
        .max(160, "Keep description under 160 characters"),

      discountType: z.enum(["percent", "flat"]),

      value: z.preprocess(
        parseFiniteNumber,
        z
          .number({ error: "Enter a valid discount amount" })
          .finite("Enter a valid discount amount")
          .positive("Discount value must be greater than 0")
      ),

      minOrderAmount: z.preprocess(
        (value) =>
          value === "" || value === null || value === undefined ? 0 : Number(value),
        z
          .number({ error: "Enter a valid minimum order amount" })
          .finite("Enter a valid minimum order amount")
          .min(0, "Minimum order cannot be negative")
      ),

      maxDiscount: z
        .preprocess(
          parseOptionalNullableNumber,
          z
            .number({ error: "Enter a valid maximum cap" })
            .finite("Enter a valid maximum cap")
            .positive("Maximum discount cap must be greater than 0")
            .nullable()
        )
        .optional(),

      usageLimit: z
        .preprocess(
          parseOptionalNullableNumber,
          z
            .number({ error: "Enter a valid whole number" })
            .int("Total usage limit must be a whole number")
            .positive("Total usage limit must be at least 1")
            .nullable()
        )
        .optional(),

      perUserLimit: z.preprocess(
        parseFiniteNumber,
        z
          .number({ error: "Enter a valid per-customer limit" })
          .int("Per-customer limit must be a whole number")
          .positive("Per-customer limit must be at least 1")
      ),

      expiresAt: z
        .string()
        .trim()
        .min(1, "Expiry date is required")
        .refine(
          (value) => !Number.isNaN(new Date(`${value}T23:59:59.999Z`).getTime()),
          "Select a valid expiry date"
        ),

      isActive: z.boolean().default(true),
    })
    .superRefine((data, ctx) => {
      if (data.discountType === "percent" && data.value > 100) {
        ctx.addIssue({
          code: "custom",
          path: ["value"],
          message: "Percentage discount cannot exceed 100%",
        });
      }

      if (requireFutureExpiry && data.expiresAt < getTodayDateInputValue()) {
        ctx.addIssue({
          code: "custom",
          path: ["expiresAt"],
          message: "Expiry date cannot be in the past",
        });
      }
    });
}

export const couponSchema = buildCouponSchema();


export const productFormSchema = z
  .object({
    name: z.string().trim().min(3, "Product name is required"),
    brand: z.string().trim().min(2, "Brand is required"),
    category: z.string().trim().min(2, "Category is required"),
    description: z.string().trim().min(10, "Description must be at least 10 characters"),
    price: z.coerce.number().positive("Price must be positive"),
    originalPrice: z.coerce.number().positive("Original price must be positive"),
    stockQuantity: z.coerce.number().int().min(0, "Stock cannot be negative"),
    isFeatured: z.boolean().default(false),
    isActive: z.boolean().default(true),
  })
  .refine((data) => data.price <= data.originalPrice, {
    message: "Selling price cannot exceed MRP (original price)",
    path: ["price"],
  });
