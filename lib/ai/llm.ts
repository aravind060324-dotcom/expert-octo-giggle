/**
 * Optional LLM client for Phase 3 polish / assistant.
 * When AI_API_KEY is unset, callers fall back to deterministic templates.
 */

export function isLlmConfigured(): boolean {
  const key = process.env.AI_API_KEY?.trim();
  return Boolean(key && !key.toLowerCase().includes("your_"));
}

export async function completeChat(opts: {
  system: string;
  user: string;
  temperature?: number;
}): Promise<string | null> {
  if (!isLlmConfigured()) return null;

  const apiKey = process.env.AI_API_KEY!.trim();
  const baseUrl =
    process.env.AI_API_BASE_URL?.replace(/\/$/, "") ||
    "https://api.openai.com/v1";
  const model = process.env.AI_MODEL?.trim() || "gpt-4o-mini";

  try {
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        temperature: opts.temperature ?? 0.2,
        messages: [
          { role: "system", content: opts.system },
          { role: "user", content: opts.user },
        ],
      }),
    });

    if (!response.ok) {
      console.error("[ai/llm]", response.status, await response.text());
      return null;
    }

    const json = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    return json.choices?.[0]?.message?.content?.trim() || null;
  } catch (error) {
    console.error(
      "[ai/llm]",
      error instanceof Error ? error.message : "LLM request failed",
    );
    return null;
  }
}
