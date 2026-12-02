import { z } from "zod";

export const supplierStatusSchema = z.enum(["active", "inactive"]);

export const supplierSchema = z.object({
  name: z.string().trim().min(2, "Supplier name is required").max(160),
  contactName: z.string().trim().max(120).optional().or(z.literal("")),
  email: z.union([z.literal(""), z.email("Enter a valid email")]).optional(),
  phone: z.string().trim().max(40).optional().or(z.literal("")),
  address: z.string().trim().max(500).optional().or(z.literal("")),
  category: z.string().trim().max(120).optional().or(z.literal("")),
  paymentTerms: z.string().trim().max(120).optional().or(z.literal("")),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
  status: supplierStatusSchema.default("active"),
});

export type SupplierInput = z.infer<typeof supplierSchema>;
