import { z } from "zod";

export const deliveryLineSchema = z.object({
  lineItemId: z.string().uuid(),
  quantityReceived: z.coerce.number().min(0, "Quantity cannot be negative"),
});

export const recordDeliverySchema = z
  .object({
    purchaseOrderId: z.string().uuid(),
    dispatchDate: z.string().optional().or(z.literal("")),
    receiptDate: z.string().optional().or(z.literal("")),
    remarks: z.string().trim().max(2000).optional().or(z.literal("")),
    lines: z.array(deliveryLineSchema).min(1),
  })
  .refine((data) => data.lines.some((line) => line.quantityReceived > 0), {
    message: "Enter a received quantity on at least one line",
    path: ["lines"],
  });

export type RecordDeliveryInput = z.infer<typeof recordDeliverySchema>;
