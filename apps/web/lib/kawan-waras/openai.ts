import "server-only";

type ModelResponse = {
  status?: string;
  output?: { type: string; content?: { type: string; text?: string }[] }[];
};

export async function askOpenAI(question: string, instructions: string, maxOutputTokens: number) {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  const model = process.env.OPENAI_MODEL_CLASSIFIER?.trim();
  if (!apiKey || !model) return null;

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        instructions,
        input: question,
        max_output_tokens: maxOutputTokens,
        store: false,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      const payload: { error?: { code?: unknown } } | null = await response.json().catch(() => null);
      const code = payload?.error?.code;
      const safeCode = typeof code === "string" && /^[a-z][a-z0-9_]{0,63}$/.test(code) ? code : "unknown";
      console.warn("Kawan Waras: OpenAI request failed", response.status, safeCode);
      return null;
    }
    const payload: ModelResponse = await response.json();
    if (payload.status !== "completed") return null;
    return payload.output?.filter(item => item.type === "message")
      .flatMap(item => item.content ?? [])
      .filter(part => part.type === "output_text")
      .map(part => part.text)
      .join("").trim() || null;
  } catch {
    console.warn("Kawan Waras: OpenAI unavailable");
    return null;
  }
}
