import { z } from "zod";

export interface PasswordRuleStatus {
  id: "length" | "uppercase" | "number" | "special";
  label: string;
  met: boolean;
}

export function getPasswordRules(password: string): PasswordRuleStatus[] {
  return [
    { id: "length", label: "8+ characters", met: password.length >= 8 },
    { id: "uppercase", label: "1 uppercase letter", met: /[A-Z]/.test(password) },
    { id: "number", label: "1 number", met: /[0-9]/.test(password) },
    { id: "special", label: "1 special character", met: /[^A-Za-z0-9]/.test(password) },
  ];
}

export function isPasswordValid(password: string): boolean {
  return getPasswordRules(password).every((rule) => rule.met);
}

export function sanitizeDigitsOnly(value: string): string {
  return value.replace(/\D/g, "");
}

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

export const productSchema = z.object({
  name: z.string().trim().min(1, "Product name is required."),
  price: z
    .string()
    .trim()
    .refine((v) => v !== "" && Number.isFinite(Number(v)) && Number(v) >= 0, "Enter a valid price."),
  salePrice: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || (Number.isFinite(Number(v)) && Number(v) >= 0), "Invalid sale price."),
  sku: z.string().trim().optional(),
  barcode: z.string().trim().optional(),
  description: z.string().optional(),
  stockQuantity: z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d+$/.test(v) && Number(v) >= 0), "Whole number >= 0 required."),
  stockTrackingEnabled: z.boolean(),
  status: z.enum(["published", "draft"]),
  categoryId: z.string().nullable().optional(),
});
