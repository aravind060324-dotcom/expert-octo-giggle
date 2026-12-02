import { z } from "zod";

export const uuidSchema = z.string().uuid("Invalid id");

export const entityIdSchema = z.object({
  id: uuidSchema,
});

export const supplierIdSchema = z.object({
  supplierId: uuidSchema,
});

export const notificationIdSchema = z.object({
  notificationId: uuidSchema,
});

export const followUpIdSchema = z.object({
  followUpId: uuidSchema,
});
