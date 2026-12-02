import { z } from "zod";

import {
  FOLLOW_UP_METHODS,
  FOLLOW_UP_OUTCOMES,
} from "@/lib/domain/follow-up";

export const createFollowUpSchema = z.object({
  supplierId: z.string().uuid("Select a supplier"),
  purchaseOrderId: z.union([z.literal(""), z.string().uuid()]).optional(),
  followUpAt: z.string().min(1, "Follow-up date/time is required"),
  assignedTo: z.union([z.literal(""), z.string().uuid()]).optional(),
  method: z.enum(FOLLOW_UP_METHODS).default("phone"),
  purpose: z.string().trim().min(2, "Purpose is required").max(500),
});

export const updateFollowUpSchema = createFollowUpSchema.extend({
  followUpId: z.string().uuid(),
});

export const completeFollowUpSchema = z
  .object({
    followUpId: z.string().uuid(),
    outcome: z.enum(FOLLOW_UP_OUTCOMES, {
      message: "Select an outcome",
    }),
    remarks: z.string().trim().max(2000).optional().or(z.literal("")),
    reviseCommitment: z.boolean().default(false),
    newCommitmentDate: z.string().optional().or(z.literal("")),
    commitmentReason: z.string().trim().max(500).optional().or(z.literal("")),
    scheduleNext: z.boolean().default(false),
    nextFollowUpAt: z.string().optional().or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    if (data.reviseCommitment) {
      if (!data.newCommitmentDate) {
        ctx.addIssue({
          code: "custom",
          message: "New commitment date is required",
          path: ["newCommitmentDate"],
        });
      }
      if (!data.commitmentReason || data.commitmentReason.trim().length < 2) {
        ctx.addIssue({
          code: "custom",
          message: "Reason is required when revising commitment",
          path: ["commitmentReason"],
        });
      }
    }
    if (data.scheduleNext && !data.nextFollowUpAt) {
      ctx.addIssue({
        code: "custom",
        message: "Next follow-up date/time is required",
        path: ["nextFollowUpAt"],
      });
    }
    // FU-05 — reject next follow-up scheduled before start of today (IST).
    if (data.scheduleNext && data.nextFollowUpAt) {
      const raw = data.nextFollowUpAt.trim();
      const isoCandidate =
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(raw) &&
        !raw.includes("Z") &&
        !raw.includes("+")
          ? `${raw.length === 16 ? `${raw}:00` : raw.slice(0, 19)}+05:30`
          : raw;
      const next = new Date(isoCandidate);
      if (!Number.isNaN(next.getTime())) {
        const parts = new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Kolkata",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).formatToParts(new Date());
        const y = parts.find((p) => p.type === "year")?.value ?? "1970";
        const m = parts.find((p) => p.type === "month")?.value ?? "01";
        const d = parts.find((p) => p.type === "day")?.value ?? "01";
        const startOfTodayIst = new Date(`${y}-${m}-${d}T00:00:00+05:30`);
        if (next.getTime() < startOfTodayIst.getTime()) {
          ctx.addIssue({
            code: "custom",
            message: "Next follow-up cannot be in the past",
            path: ["nextFollowUpAt"],
          });
        }
      }
    }
  });

export type CreateFollowUpInput = z.infer<typeof createFollowUpSchema>;
export type CompleteFollowUpInput = z.infer<typeof completeFollowUpSchema>;
