import { z } from "zod";

export const indianPhoneRegex = /^[6-9]\d{9}$/;
export const indianPinRegex = /^[1-9]\d{5}$/;

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z
    .string()
    .min(1, "Password is required")
    .max(128, "Password is too long"),
});

export const registerSchema = z
  .object({
    name: z.string().trim().min(2, "Full name must be at least 2 characters"),
    email: z.string().trim().email("Enter a valid email address"),
    phone: z
      .string()
      .trim()
      .regex(indianPhoneRegex, "Enter a valid 10-digit Indian mobile number"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(128, "Password must be at most 128 characters"),
    confirmPassword: z.string(),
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
      .max(128, "Password must be at most 128 characters"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const addressSchema = z.object({
  label: z.string().trim().min(2, "Label is required (e.g., Home, Office)"),
  fullName: z.string().trim().min(2, "Recipient name is required"),
  phone: z
    .string()
    .trim()
    .regex(indianPhoneRegex, "Enter a valid 10-digit Indian mobile number"),
  line1: z.string().trim().min(5, "Street address / flat details are required"),
  line2: z.string().trim().optional(),
  city: z.string().trim().min(2, "City is required"),
  state: z.string().trim().min(2, "State is required"),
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
  name: z.string().trim().min(2, "Full name is required"),
  phone: z
    .string()
    .trim()
    .regex(indianPhoneRegex, "Enter a valid 10-digit Indian mobile number"),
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
