import { z } from "zod";

import { PO_PRIORITIES, PO_STATUSES } from "@/lib/domain/po-status";

export const poLineSchema = z.object({
  material: z.string().trim().min(1, "Material is required").max(160),
  partNumber: z.string().trim().max(80).optional().or(z.literal("")),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  quantityOrdered: z.coerce.number().positive("Quantity must be greater than 0"),
  uom: z.string().trim().min(1).max(32).default("pcs"),
  unitPrice: z.union([z.literal(""), z.coerce.number().min(0)]).optional(),
});

export const createPurchaseOrderSchema = z
  .object({
    supplierId: z.string().uuid("Select a supplier"),
    poNumber: z.string().trim().min(1, "PO number is required").max(64),
    poDate: z.string().min(1, "PO date is required"),
    committedDeliveryDate: z.string().min(1, "Commitment date is required"),
    priority: z.enum(PO_PRIORITIES).default("medium"),
    ownerId: z.union([z.literal(""), z.string().uuid()]).optional(),
    notes: z.string().trim().max(2000).optional().or(z.literal("")),
    lines: z.array(poLineSchema).min(1, "Add at least one line item"),
  })
  .refine(
    (data) => data.committedDeliveryDate >= data.poDate,
    {
      message: "Commitment date should be on or after the PO date",
      path: ["committedDeliveryDate"],
    },
  );

export const updatePurchaseOrderSchema = z.object({
  supplierId: z.string().uuid("Select a supplier"),
  poNumber: z.string().trim().min(1, "PO number is required").max(64),
  poDate: z.string().min(1, "PO date is required"),
  priority: z.enum(PO_PRIORITIES),
  ownerId: z.union([z.literal(""), z.string().uuid()]).optional(),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
});

export const transitionStatusSchema = z.object({
  purchaseOrderId: z.string().uuid(),
  status: z.enum(PO_STATUSES),
});

export const reviseCommitmentSchema = z.object({
  purchaseOrderId: z.string().uuid(),
  newDate: z.string().min(1, "New date is required"),
  reason: z.string().trim().min(3, "Reason is required").max(1000),
});

export type CreatePurchaseOrderInput = z.infer<typeof createPurchaseOrderSchema>;
export type UpdatePurchaseOrderInput = z.infer<typeof updatePurchaseOrderSchema>;
