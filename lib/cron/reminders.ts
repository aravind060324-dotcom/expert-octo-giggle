import type { SupabaseClient } from "@supabase/supabase-js";

import { resolveAppUrl } from "@/lib/app-url";
import { istDayBounds } from "@/lib/domain/follow-up";
import { isOverdue } from "@/lib/domain/overdue";
import type { PoStatus } from "@/lib/domain/po-status";
import { poPendingQuantity } from "@/lib/domain/quantities";
import {
  followUpDueEmailHtml,
  poOverdueEmailHtml,
} from "@/lib/email/resend";
import { formatDate, formatDateTime } from "@/lib/format";
import { dispatchUserAlert } from "@/lib/notifications/dispatch";
import {
  followUpDueDedupeKey,
  poApproachingDedupeKey,
  poCriticalUnconfirmedDedupeKey,
  poNewlyOverdueDedupeKey,
} from "@/lib/notifications/dedupe";

export type ReminderRunSummary = {
  followUpsNotified: number;
  followUpsSkipped: number;
  posNotified: number;
  posSkipped: number;
  emailsSent: number;
  emailsFailed: number;
  emailsSkipped: number;
  whatsappSent: number;
  whatsappFailed: number;
  errors: string[];
};

type NamedSupplier = { name: string } | { name: string }[] | null;

type OpenFollowUpRow = {
  id: string;
  organization_id: string;
  supplier_id: string;
  purchase_order_id: string | null;
  follow_up_at: string;
  assigned_to: string | null;
  purpose: string;
  status: string;
  suppliers: NamedSupplier;
};

type PoRow = {
  id: string;
  organization_id: string;
  supplier_id: string;
  po_number: string;
  current_committed_delivery_date: string;
  priority: string;
  owner_id: string | null;
  status: string;
  suppliers: NamedSupplier;
  purchase_order_items: {
    quantity_ordered: number;
    quantity_received: number;
  }[];
};

function supplierName(value: NamedSupplier): string {
  if (!value) return "Supplier";
  if (Array.isArray(value)) return value[0]?.name ?? "Supplier";
  return value.name;
}

function daysUntilCommitment(commitmentDate: string, today: Date): number {
  const target = new Date(`${commitmentDate}T12:00:00+05:30`);
  const start = new Date(today);
  start.setHours(12, 0, 0, 0);
  return Math.ceil((target.getTime() - start.getTime()) / 86_400_000);
}

/**
 * Process reminder events for all orgs. Idempotent via dedupe_key.
 * Phase 2: respects notification preferences, quiet hours, WhatsApp.
 */
export async function runReminderJob(
  admin: SupabaseClient,
  now: Date = new Date(),
): Promise<ReminderRunSummary> {
  const summary: ReminderRunSummary = {
    followUpsNotified: 0,
    followUpsSkipped: 0,
    posNotified: 0,
    posSkipped: 0,
    emailsSent: 0,
    emailsFailed: 0,
    emailsSkipped: 0,
    whatsappSent: 0,
    whatsappFailed: 0,
    errors: [],
  };

  const { day, end } = istDayBounds(now);
  const appUrl = resolveAppUrl();

  const { data: followUps, error: followUpError } = await admin
    .from("follow_up_tasks")
    .select(
      "id, organization_id, supplier_id, purchase_order_id, follow_up_at, assigned_to, purpose, status, suppliers(name)",
    )
    .eq("status", "open")
    .lt("follow_up_at", end.toISOString())
    .limit(2000);

  if (followUpError) {
    summary.errors.push(`follow_ups: ${followUpError.message}`);
  }

  for (const row of (followUps ?? []) as unknown as OpenFollowUpRow[]) {
    const recipientId = row.assigned_to;
    if (!recipientId) continue;
    const name = supplierName(row.suppliers);

    try {
      const channels = await dispatchUserAlert(admin, {
        organizationId: row.organization_id,
        userId: recipientId,
        type: "follow_up_due",
        title: `Follow-up due: ${name}`,
        body: row.purpose,
        entityType: "follow_up_task",
        entityId: row.id,
        dedupeKey: followUpDueDedupeKey(row.id, day),
        now,
        email: {
          toName: "there",
          subject: `Follow-up due — ${name}`,
          html: followUpDueEmailHtml({
            assigneeName: "there",
            purpose: row.purpose,
            supplierName: name,
            followUpAtLabel: formatDateTime(row.follow_up_at),
            appUrl,
          }),
          text: `Follow-up due for ${name}: ${row.purpose}`,
        },
      });

      if (channels.inApp === "created") summary.followUpsNotified += 1;
      else if (channels.inApp === "skipped") summary.followUpsSkipped += 1;
      if (channels.email === "sent") summary.emailsSent += 1;
      else if (channels.email === "failed") summary.emailsFailed += 1;
      else if (
        channels.email === "skipped" ||
        channels.email === "suppressed"
      ) {
        summary.emailsSkipped += 1;
      }
      if (channels.whatsapp === "sent") summary.whatsappSent += 1;
      else if (channels.whatsapp === "failed") summary.whatsappFailed += 1;
      summary.errors.push(...channels.errors);
    } catch (error) {
      summary.errors.push(
        `follow_up ${row.id}: ${error instanceof Error ? error.message : "failed"}`,
      );
    }
  }

  const { data: purchaseOrders, error: poError } = await admin
    .from("purchase_orders")
    .select(
      "id, organization_id, supplier_id, po_number, current_committed_delivery_date, priority, owner_id, status, suppliers(name), purchase_order_items(quantity_ordered, quantity_received)",
    )
    .not("status", "in", '("delivered","cancelled")')
    .limit(5000);

  if (poError) {
    summary.errors.push(`purchase_orders: ${poError.message}`);
  }

  for (const po of (purchaseOrders ?? []) as unknown as PoRow[]) {
    const recipientId = po.owner_id;
    if (!recipientId) continue;
    const name = supplierName(po.suppliers);

    const pending = poPendingQuantity(
      (po.purchase_order_items ?? []).map((line) => ({
        orderedQuantity: Number(line.quantity_ordered),
        receivedQuantity: Number(line.quantity_received),
      })),
    );

    const overdue = isOverdue(
      {
        currentCommittedDeliveryDate: po.current_committed_delivery_date,
        pendingQuantity: pending,
        status: po.status as PoStatus,
      },
      now,
    );

    const days = daysUntilCommitment(
      po.current_committed_delivery_date,
      now,
    );

    const events: {
      type: string;
      title: string;
      body: string;
      dedupeKey: string;
      emailSubject: string;
      emailText: string;
    }[] = [];

    if (overdue) {
      events.push({
        type: "po_newly_overdue",
        title: `Overdue PO ${po.po_number}`,
        body: `${name} — commitment ${formatDate(po.current_committed_delivery_date)}`,
        dedupeKey: poNewlyOverdueDedupeKey(po.id, day),
        emailSubject: `Overdue PO ${po.po_number}`,
        emailText: `PO ${po.po_number} is overdue`,
      });
    } else if ([3, 5, 7].includes(days) && pending > 0) {
      events.push({
        type: "po_approaching",
        title: `PO ${po.po_number} due in ${days} days`,
        body: `${name} — ${formatDate(po.current_committed_delivery_date)}`,
        dedupeKey: poApproachingDedupeKey(po.id, days, day),
        emailSubject: `PO ${po.po_number} due in ${days} days`,
        emailText: `PO ${po.po_number} is due in ${days} days`,
      });
    }

    if (
      po.priority === "critical" &&
      (po.status === "created" || po.status === "awaiting_confirmation")
    ) {
      events.push({
        type: "po_critical_unconfirmed",
        title: `Critical PO ${po.po_number} unconfirmed`,
        body: `${name} still needs confirmation`,
        dedupeKey: poCriticalUnconfirmedDedupeKey(po.id, day),
        emailSubject: `Critical unconfirmed PO ${po.po_number}`,
        emailText: `Critical PO ${po.po_number} is unconfirmed`,
      });
    }

    for (const event of events) {
      try {
        const html =
          event.type === "po_newly_overdue" || event.type === "po_approaching"
            ? poOverdueEmailHtml({
                ownerName: "there",
                poNumber: po.po_number,
                supplierName: name,
                commitmentLabel: formatDate(po.current_committed_delivery_date),
                appUrl,
              })
            : `<p>${event.body}</p>`;

        const channels = await dispatchUserAlert(admin, {
          organizationId: po.organization_id,
          userId: recipientId,
          type: event.type,
          title: event.title,
          body: event.body,
          entityType: "purchase_order",
          entityId: po.id,
          dedupeKey: event.dedupeKey,
          now,
          email: {
            toName: "there",
            subject: event.emailSubject,
            html,
            text: event.emailText,
          },
        });

        if (channels.inApp === "created") summary.posNotified += 1;
        else if (channels.inApp === "skipped") summary.posSkipped += 1;
        if (channels.email === "sent") summary.emailsSent += 1;
        else if (channels.email === "failed") summary.emailsFailed += 1;
        else if (
          channels.email === "skipped" ||
          channels.email === "suppressed"
        ) {
          summary.emailsSkipped += 1;
        }
        if (channels.whatsapp === "sent") summary.whatsappSent += 1;
        else if (channels.whatsapp === "failed") summary.whatsappFailed += 1;
        summary.errors.push(...channels.errors);
      } catch (error) {
        summary.errors.push(
          `po ${po.id}/${event.type}: ${error instanceof Error ? error.message : "failed"}`,
        );
      }
    }
  }

  return summary;
}
