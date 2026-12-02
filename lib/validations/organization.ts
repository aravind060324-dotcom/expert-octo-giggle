import { z } from "zod";

export const onboardingSchema = z.object({
  companyName: z.string().trim().min(2, "Company name is required").max(160),
  industry: z.string().trim().max(120).optional().or(z.literal("")),
  address: z.string().trim().max(500).optional().or(z.literal("")),
  contact: z.string().trim().max(200).optional().or(z.literal("")),
});

export const organizationSettingsSchema = z.object({
  name: z.string().trim().min(2, "Company name is required").max(160),
  industry: z.string().trim().max(120).optional().or(z.literal("")),
  address: z.string().trim().max(500).optional().or(z.literal("")),
  contact: z.string().trim().max(200).optional().or(z.literal("")),
  timezone: z.string().trim().min(1).max(64).default("Asia/Kolkata"),
  defaultPoOwnerId: z.union([z.literal(""), z.string().uuid()]).optional(),
  defaultFollowUpAssigneeId: z
    .union([z.literal(""), z.string().uuid()])
    .optional(),
  autoAssignFollowUpsToPoOwner: z.boolean().default(true),
});

export type OnboardingInput = z.infer<typeof onboardingSchema>;
export type OrganizationSettingsInput = z.infer<typeof organizationSettingsSchema>;
