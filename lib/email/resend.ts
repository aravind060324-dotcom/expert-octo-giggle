export type SendEmailInput = {
  to: string;
  subject: string;
  html: string;
  text?: string;
};

export type SendEmailResult =
  | { ok: true; id?: string }
  | { ok: false; skipped?: boolean; error: string };

/**
 * Send via Resend HTTP API. Skips cleanly when EMAIL_API_KEY is unset
 * so local/dev and in-app notifications still work.
 */
export async function sendEmail(
  input: SendEmailInput,
): Promise<SendEmailResult> {
  const apiKey = process.env.EMAIL_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();

  if (
    !apiKey ||
    apiKey.includes("your_email") ||
    apiKey.toLowerCase().includes("placeholder")
  ) {
    return {
      ok: false,
      skipped: true,
      error: "EMAIL_API_KEY not configured; email skipped",
    };
  }

  if (!from || isPlaceholderEmailFrom(from)) {
    return {
      ok: false,
      skipped: true,
      error: "EMAIL_FROM not configured; email skipped",
    };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [input.to],
        subject: input.subject,
        html: input.html,
        text: input.text,
      }),
    });

    const payload = (await response.json().catch(() => ({}))) as {
      id?: string;
      message?: string;
      name?: string;
    };

    if (!response.ok) {
      const message =
        payload.message ?? payload.name ?? `Resend HTTP ${response.status}`;
      console.error("[email] send failed", { to: input.to, message });
      return { ok: false, error: message };
    }

    return { ok: true, id: payload.id };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown email failure";
    console.error("[email] send exception", { to: input.to, message });
    return { ok: false, error: message };
  }
}

export function followUpDueEmailHtml(opts: {
  assigneeName: string;
  purpose: string;
  supplierName: string;
  followUpAtLabel: string;
  appUrl?: string;
}) {
  const link = opts.appUrl
    ? `<p><a href="${opts.appUrl}/follow-ups">Open follow-ups</a></p>`
    : "";
  return `
    <p>Hi ${escapeHtml(opts.assigneeName)},</p>
    <p>You have a supplier follow-up due:</p>
    <ul>
      <li><strong>Supplier:</strong> ${escapeHtml(opts.supplierName)}</li>
      <li><strong>When:</strong> ${escapeHtml(opts.followUpAtLabel)}</li>
      <li><strong>Purpose:</strong> ${escapeHtml(opts.purpose)}</li>
    </ul>
    ${link}
    <p>— VendorTrack</p>
  `;
}

export function poOverdueEmailHtml(opts: {
  ownerName: string;
  poNumber: string;
  supplierName: string;
  commitmentLabel: string;
  appUrl?: string;
}) {
  const link = opts.appUrl
    ? `<p><a href="${opts.appUrl}/purchase-orders">Open purchase orders</a></p>`
    : "";
  return `
    <p>Hi ${escapeHtml(opts.ownerName)},</p>
    <p>Purchase order <strong>${escapeHtml(opts.poNumber)}</strong> for
    ${escapeHtml(opts.supplierName)} is overdue (commitment ${escapeHtml(opts.commitmentLabel)}).</p>
    ${link}
    <p>— VendorTrack</p>
  `;
}

function isPlaceholderEmailFrom(from: string): boolean {
  const lower = from.toLowerCase();
  return (
    lower.includes("yourdomain") ||
    lower.includes("example.com") ||
    lower.includes("placeholder")
  );
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
