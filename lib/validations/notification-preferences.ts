import { z } from "zod";

const timeOptional = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM")
  .or(z.literal(""))
  .optional();

export const notificationPreferencesSchema = z.object({
  inAppEnabled: z.boolean().default(true),
  emailEnabled: z.boolean().default(true),
  whatsappEnabled: z.boolean().default(false),
  whatsappPhone: z.string().trim().max(32).optional().or(z.literal("")),
  quietHoursStart: timeOptional,
  quietHoursEnd: timeOptional,
  timezone: z.string().trim().min(1).max(64).default("Asia/Kolkata"),
});

export type NotificationPreferencesInput = z.infer<
  typeof notificationPreferencesSchema
>;
