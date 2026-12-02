import type { SupabaseClient } from "@supabase/supabase-js";

export type CreateNotificationInput = {
  organizationId: string;
  userId: string;
  type: string;
  title: string;
  body?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  dedupeKey: string;
};

/**
 * Insert an in-app notification. On unique dedupe conflict, returns skipped.
 * Works with user client or service-role admin client.
 */
export async function createNotification(
  supabase: SupabaseClient,
  input: CreateNotificationInput,
): Promise<"created" | "skipped" | "error"> {
  const { error } = await supabase.from("notifications").insert({
    organization_id: input.organizationId,
    user_id: input.userId,
    type: input.type,
    title: input.title,
    body: input.body ?? null,
    entity_type: input.entityType ?? null,
    entity_id: input.entityId ?? null,
    dedupe_key: input.dedupeKey,
  });

  if (!error) return "created";

  // unique_violation on (organization_id, dedupe_key)
  if (error.code === "23505") return "skipped";

  console.error("[notifications] insert failed", {
    dedupeKey: input.dedupeKey,
    message: error.message,
  });
  return "error";
}
