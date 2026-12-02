import { z } from "zod";

export const userRoleSchema = z.enum([
  "admin",
  "procurement_manager",
  "procurement_executive",
  "viewer",
]);

export const updateUserRoleSchema = z.object({
  userId: z.string().uuid(),
  role: userRoleSchema,
});

export const inviteUserSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(120),
  email: z.email("Enter a valid email"),
  password: z.string().min(8, "Temporary password must be at least 8 characters").max(128),
  role: userRoleSchema,
});

export type InviteUserInput = z.infer<typeof inviteUserSchema>;
