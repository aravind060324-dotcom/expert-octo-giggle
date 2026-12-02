/**
 * WhatsApp Cloud API client (Meta Business Platform).
 * No-ops when credentials are missing so local/dev stays safe.
 */

export type WhatsAppSendResult =
  | { ok: true; messageId: string | null; skipped?: boolean }
  | { ok: false; error: string; skipped?: boolean };

function configured() {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  return Boolean(token && phoneNumberId);
}

export function isWhatsAppConfigured(): boolean {
  return configured();
}

export async function sendWhatsAppText(opts: {
  toPhoneE164: string;
  body: string;
}): Promise<WhatsAppSendResult> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  if (!token || !phoneNumberId) {
    return { ok: true, messageId: null, skipped: true };
  }

  const to = opts.toPhoneE164.replace(/[^\d]/g, "");
  if (to.length < 8) {
    return { ok: false, error: "Invalid WhatsApp phone number" };
  }

  try {
    const response = await fetch(
      `https://graph.facebook.com/v21.0/${phoneNumberId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to,
          type: "text",
          text: { preview_url: false, body: opts.body.slice(0, 4000) },
        }),
      },
    );
    const json = (await response.json()) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string };
    };
    if (!response.ok) {
      return {
        ok: false,
        error: json.error?.message ?? `WhatsApp API ${response.status}`,
      };
    }
    return { ok: true, messageId: json.messages?.[0]?.id ?? null };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "WhatsApp send failed",
    };
  }
}
