import { NextResponse } from "next/server";

import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Meta WhatsApp Cloud API webhook.
 * Configure callback URL to /api/webhooks/whatsapp and set WHATSAPP_VERIFY_TOKEN.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");
  const expected = process.env.WHATSAPP_VERIFY_TOKEN?.trim();

  if (mode === "subscribe" && expected && token === expected && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }
  return NextResponse.json({ error: "Forbidden" }, { status: 403 });
}

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  try {
    const admin = createAdminClient();
    const entries =
      (payload as { entry?: Array<{ changes?: Array<{ value?: unknown }> }> })
        ?.entry ?? [];

    for (const entry of entries) {
      for (const change of entry.changes ?? []) {
        const value = change.value as {
          messages?: Array<{
            from?: string;
            id?: string;
            text?: { body?: string };
            timestamp?: string;
          }>;
          statuses?: Array<{ id?: string; status?: string }>;
        };

        for (const message of value.messages ?? []) {
          await admin.from("whatsapp_message_logs").insert({
            organization_id: null,
            direction: "inbound",
            phone: message.from ?? null,
            body: message.text?.body ?? null,
            external_id: message.id ?? null,
            status: "received",
            raw_payload: message,
          });
        }

        for (const status of value.statuses ?? []) {
          if (!status.id) continue;
          await admin
            .from("whatsapp_message_logs")
            .update({ status: status.status ?? "unknown" })
            .eq("external_id", status.id);
        }
      }
    }
  } catch (error) {
    console.error(
      "[whatsapp webhook]",
      error instanceof Error ? error.message : error,
    );
  }

  // Always 200 so Meta does not retry aggressively on logging failures.
  return NextResponse.json({ ok: true });
}
