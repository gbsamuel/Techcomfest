/**
 * Adaptor Gemini (SDK resmi @google/genai). HANYA di server — kunci API dari env Vercel,
 * tidak pernah di repo, di kode klien, atau di grup chat.
 *
 *   GEMINI_API_KEY = (dari Google AI Studio)
 *   GEMINI_MODEL   = satu atau beberapa model, dipisah koma, urut prioritas,
 *                    mis. "gemini-3.8-flash,gemini-3.5-flash-lite". Kuota gratis dihitung PER MODEL,
 *                    jadi bila model pertama kena 429 otomatis pindah ke berikutnya.
 *
 * Function calling dijalankan MANUAL (bukan otomatis SDK) supaya tool tulis bisa berhenti di kartu konfirmasi.
 * Konten model dikirim balik apa adanya (`raw`) agar thoughtSignature model terbaru ikut terkirim.
 */
import { FunctionCallingConfigMode, GoogleGenAI, ThinkingLevel, type Content, type Part } from "@google/genai";
import type { LlmClient, ToolCall, Turn } from "./types";

export interface GeminiOptions {
  apiKey: string;
  /** Satu model atau rantai cadangan (urut prioritas). */
  model: string | string[];
  /** Rendah = lebih patuh pada data tool. [teknis] */
  temperature?: number;
  maxOutputTokens?: number;
  /**
   * Seberapa lama model "berpikir" sebelum menjawab. "low" (bawaan) = jauh lebih cepat; cukup untuk
   * memanggil tool & menjawab singkat. "default" = biarkan model memilih. [teknis; uji 11 Des: 10–30 dtk/jawaban]
   */
  thinking?: "minimal" | "low" | "default";
  /** Untuk unit test (tanpa jaringan). */
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}

export function geminiFromEnv(env: Record<string, string | undefined> = process.env): LlmClient {
  const apiKey = env.GEMINI_API_KEY;
  const model = env.GEMINI_MODEL;
  if (!apiKey) throw new Error("GEMINI_API_KEY belum diisi (env Vercel).");
  if (!model) throw new Error("GEMINI_MODEL belum diisi (pilih model Flash paket gratis di AI Studio).");
  return geminiClient({ apiKey, model: model.split(",").map((m) => m.trim()).filter(Boolean) });
}

/** Konten mentah model disimpan bersama nama modelnya; hanya dikirim balik ke model yang SAMA. */
interface RawContent {
  model: string;
  content: Content;
}

function toContent(turn: Turn, model: string): Content {
  switch (turn.role) {
    case "user":
      return { role: "user", parts: [{ text: turn.text }] };
    case "model":
      if (turn.raw && (turn.raw as RawContent).model === model) return (turn.raw as RawContent).content;
      return {
        role: "model",
        parts: [
          ...(turn.text ? [{ text: turn.text }] : []),
          ...turn.calls.map((c): Part => ({ functionCall: { id: c.id, name: c.name, args: c.args } })),
        ],
      };
    case "tool":
      return {
        role: "user",
        parts: turn.results.map((r): Part => ({ functionResponse: { id: r.id, name: r.name, response: r.response } })),
      };
  }
}

/** Error dari penyedia model, dengan kode HTTP & jenis kuota (untuk log & pesan). */
export class LlmError extends Error {
  constructor(
    public readonly status: number | null,
    message: string,
    public readonly quota: "menit" | "harian" | null = null,
  ) {
    super(message);
  }
}

/** Coba ulang untuk kuota per menit (429) & server sibuk (500/503). Total tunggu dijaga < batas waktu fungsi Vercel. */
export const RETRY = Object.freeze({ attempts: 3, delaysMs: [2000, 5000], maxDelayMs: 8000, statuses: [429, 500, 503] });
/** Lama model dilewati setelah kuotanya habis. [teknis] */
export const SKIP_MS = Object.freeze({ menit: 60_000, harian: 60 * 60_000, lain: 60_000 });

const statusOf = (e: unknown): number | null => {
  const s = (e as { status?: unknown })?.status;
  return typeof s === "number" ? s : null;
};
const messageOf = (e: unknown) => String((e as Error)?.message ?? e);

/** Gemini menyebut jenis kuota di detail 429 (quotaId …PerDay… / …PerMinute…). */
export function quotaKind(e: unknown): "menit" | "harian" | null {
  const m = messageOf(e);
  if (/per\s*day|PerDay/i.test(m)) return "harian";
  if (/per\s*minute|PerMinute/i.test(m)) return "menit";
  return null;
}

/** Gemini kadang menyebut "retryDelay": "7s" di pesan 429. */
function suggestedDelayMs(e: unknown): number | null {
  const m = /retryDelay[\\"]*\s*:\s*[\\"]*(\d+(?:\.\d+)?)s/.exec(messageOf(e));
  return m ? Math.ceil(Number(m[1]) * 1000) : null;
}

export function geminiClient(o: GeminiOptions): LlmClient {
  const ai = new GoogleGenAI({ apiKey: o.apiKey, ...(o.fetch && { httpOptions: { fetch: o.fetch } }) });
  const sleep = o.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const now = o.now ?? Date.now;
  const models = Array.isArray(o.model) ? o.model : [o.model];
  if (!models.length) throw new Error("model kosong");
  const skipUntil = new Map<string, number>();
  // Model lama (2.5) bisa menolak thinkingLevel → matikan per model lalu ingat.
  const noThinking = new Set<string>();
  const wantThinking = (o.thinking ?? "low") !== "default";

  async function call(model: string, turns: Turn[], system: string, tools: Parameters<LlmClient["generate"]>[0]["tools"]) {
    return ai.models.generateContent({
      model,
      contents: turns.map((t) => toContent(t, model)),
      config: {
        systemInstruction: system,
        tools: [{ functionDeclarations: tools.map((t) => ({ name: t.name, description: t.description, parametersJsonSchema: t.parameters })) }],
        toolConfig: { functionCallingConfig: { mode: FunctionCallingConfigMode.AUTO } },
        temperature: o.temperature ?? 0.4,
        maxOutputTokens: o.maxOutputTokens ?? 1024,
        ...(wantThinking && !noThinking.has(model) && {
          thinkingConfig: { thinkingLevel: o.thinking === "minimal" ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW },
        }),
      },
    });
  }

  /** Satu model, dengan coba ulang. Melempar LlmError bila gagal. */
  async function tryModel(model: string, turns: Turn[], system: string, tools: Parameters<LlmClient["generate"]>[0]["tools"], isLast: boolean) {
    for (let attempt = 1; ; attempt++) {
      try {
        return await call(model, turns, system, tools);
      } catch (e) {
        const status = statusOf(e);
        if (status === 400 && !noThinking.has(model) && wantThinking && /thinking/i.test(messageOf(e))) {
          noThinking.add(model);
          attempt--;
          continue;
        }
        const quota = status === 429 ? quotaKind(e) : null;
        // Kuota harian habis → percuma menunggu; langsung ke model cadangan.
        const retryable = status !== null && RETRY.statuses.includes(status) && quota !== "harian";
        // Masih ada cadangan → cukup 1 kali coba ulang supaya tidak lama.
        const maxAttempts = isLast ? RETRY.attempts : 2;
        if (retryable && attempt < maxAttempts) {
          await sleep(Math.min(suggestedDelayMs(e) ?? RETRY.delaysMs[attempt - 1] ?? 5000, RETRY.maxDelayMs));
          continue;
        }
        throw new LlmError(status, messageOf(e).slice(0, 300), quota);
      }
    }
  }

  return {
    async generate({ system, turns, tools }) {
      const available = models.filter((m) => (skipUntil.get(m) ?? 0) <= now());
      const queue = available.length ? available : models; // semua sedang dilewati → coba lagi dari awal
      let lastErr: LlmError | null = null;
      for (let i = 0; i < queue.length; i++) {
        const model = queue[i]!;
        try {
          const res = await tryModel(model, turns, system, tools, i === queue.length - 1);
          const content = res.candidates?.[0]?.content;
          const parts = content?.parts ?? [];
          const text = parts
            .filter((p) => typeof p.text === "string" && !p.thought)
            .map((p) => p.text)
            .join("")
            .trim();
          const calls: ToolCall[] = parts
            .filter((p) => p.functionCall?.name)
            .map((p) => ({ id: p.functionCall!.id, name: p.functionCall!.name!, args: p.functionCall!.args ?? {} }));
          return { text, calls, raw: content ? ({ model, content } satisfies RawContent) : undefined, model };
        } catch (e) {
          lastErr = e instanceof LlmError ? e : new LlmError(null, messageOf(e));
          // Hanya kuota/sibuk yang pantas pindah model; error lain (kunci salah, argumen) langsung dilempar.
          if (lastErr.status === null || !RETRY.statuses.includes(lastErr.status)) throw lastErr;
          skipUntil.set(model, now() + (lastErr.quota === "harian" ? SKIP_MS.harian : lastErr.quota === "menit" ? SKIP_MS.menit : SKIP_MS.lain));
        }
      }
      throw lastErr!;
    },
  };
}
