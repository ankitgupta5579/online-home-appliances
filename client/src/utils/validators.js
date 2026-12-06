import { z } from "zod";

export const indianPhoneRegex = /^[6-9]\d{9}$/;
export const indianPinRegex = /^[1-9]\d{5}$/;

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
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
      .min(6, "Password must be at least 6 characters")
      .max(64, "Password is too long"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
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

export const couponSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3, "Code must be at least 3 characters")
    .max(20)
    .transform((v) => v.toUpperCase()),
  description: z.string().trim().min(5, "Description is required"),
  discountType: z.enum(["percent", "flat"]),
  value: z.coerce.number().positive("Value must be greater than 0"),
  minOrderAmount: z.coerce.number().min(0, "Minimum order cannot be negative"),
  maxDiscount: z.coerce.number().min(0).optional(),
  expiresAt: z.string().min(1, "Expiry date is required"),
  isActive: z.boolean().default(true),
});

export const productFormSchema = z.object({
  name: z.string().trim().min(3, "Product name is required"),
  brand: z.string().trim().min(2, "Brand is required"),
  category: z.string().trim().min(2, "Category is required"),
  description: z.string().trim().min(10, "Description must be at least 10 characters"),
  price: z.coerce.number().positive("Price must be positive"),
  originalPrice: z.coerce.number().positive("Original price must be positive"),
  stockQuantity: z.coerce.number().int().min(0, "Stock cannot be negative"),
  isActive: z.boolean().default(true),
});
