/**
 * Orkestrator Kawan Waras (dijalankan di server, satu permintaan = satu jawaban, tanpa menyimpan chat).
 *
 * Urutan:
 *  1. Rapikan riwayat dari perangkat (maks 12 pesan, maks 1000 karakter per pesan).
 *  2. Cek krisis pada pesan terakhir (lapis kedua; lapis pertama di perangkat) → respons tetap, TANPA Gemini.
 *  3. Jawaban lokal (FAQ aplikasi, strategi pendapatan) → 0 permintaan Gemini.
 *  4. Samarkan identitas; selipkan data pengemudi + FAQ relevan ke prompt (retrieval lokal) → biasanya 1 permintaan.
 *  5. Gemini tidak tersedia → mode dasar (aturan lokal).
 *  6. Loop tool (maks 4 putaran): baca → hasil dikirim ke model; tulis → berhenti & kembalikan kartu konfirmasi.
 *  5. Penjaga keluaran.
 */
import { CRISIS_RESPONSE, detectCrisis, redact } from "@narik-waras/models";
import { guardReply } from "./guard";
import { basicMode, buildContext, localAnswer } from "./local";
import { systemPrompt } from "./prompt";
import {
  FEATURE_LINKS,
  TOOL_DECLARATIONS,
  ToolArgError,
  describeAction,
  isWriteTool,
  localToday,
  revalidate,
  runReadTool,
  toWriteAction,
} from "./tools";
import type { ChatMessage, ChatReply, FeatureLink, KawanWarasStore, LlmClient, Turn, WriteAction } from "./types";

export const LIMITS = Object.freeze({ maxMessages: 12, maxChars: 1000, maxRounds: 4 });

export const TEXT = {
  unavailable: "Kawan Waras lagi nggak bisa dihubungi. Semua tombol di aplikasi tetap bisa dipakai ya.",
  tooManyRounds: "Maaf, aku belum bisa jawab itu. Coba tanya dengan kalimat lain ya.",
  confirmPrompt: "Cek dulu ya, sudah benar? Tekan Simpan kalau sudah.",
  empty: "Maaf, aku belum nangkep. Bisa diulang?",
  saved: "Tersimpan. Makasih sudah dicatat.",
};

export interface ChatDeps {
  store: KawanWarasStore;
  llm: LlmClient;
  now?: Date;
  timeZone?: string;
}

/** Rapikan kiriman perangkat. Melempar bila bentuknya salah. */
export function sanitizeMessages(input: unknown): ChatMessage[] {
  if (!Array.isArray(input)) throw new ToolArgError("messages harus array");
  const msgs = input
    .filter((m): m is ChatMessage => !!m && (m.role === "user" || m.role === "model") && typeof m.text === "string")
    .map((m) => ({ role: m.role, text: m.text.trim().slice(0, LIMITS.maxChars) }))
    .filter((m) => m.text.length > 0)
    .slice(-LIMITS.maxMessages);
  if (!msgs.length || msgs[msgs.length - 1]!.role !== "user") throw new ToolArgError("pesan terakhir harus dari pengguna");
  return msgs;
}

export async function runChat(messages: ChatMessage[], deps: ChatDeps): Promise<ChatReply> {
  const msgs = sanitizeMessages(messages);
  const last = msgs[msgs.length - 1]!;
  if (detectCrisis(last.text).crisis) {
    return { reply: CRISIS_RESPONSE.text, crisis: true, link: "butuh_bantuan" };
  }

  const local = localAnswer(last.text);
  if (local) return local;

  const today = localToday(deps.now ?? new Date(), deps.timeZone);
  const system = systemPrompt(today) + (await buildContext(deps.store, today, redact(last.text)));
  const turns: Turn[] = msgs.map((m) =>
    m.role === "user" ? { role: "user", text: redact(m.text) } : { role: "model", text: m.text, calls: [] },
  );
  let link: FeatureLink | undefined;
  let usedModel: string | undefined;

  for (let round = 0; round < LIMITS.maxRounds; round++) {
    let res: Awaited<ReturnType<LlmClient["generate"]>>;
    try {
      res = await deps.llm.generate({ system, turns, tools: TOOL_DECLARATIONS });
    } catch (e) {
      const status = (e as { status?: unknown })?.status;
      const quota = (e as { quota?: unknown })?.quota;
      const reason = typeof status === "number" ? `${status}${typeof quota === "string" ? `-${quota}` : ""}` : "error";
      // Tetap melayani dengan aturan lokal; kartu konfirmasi tetap divalidasi sama.
      return { ...(await basicMode(last.text, deps.store, today)), unavailable: true, reason };
    }
    if (res.model) usedModel = res.model;
    const meta = () => ({ ...(link && { link }), ...(usedModel && { model: usedModel }) });
    if (!res.calls.length) {
      const g = guardReply(res.text || TEXT.empty);
      return { reply: g.text, ...meta(), ...(g.violation && { guarded: g.violation }) };
    }
    // Tombol fitur diproses dulu, supaya tidak hilang bila di jawaban yang sama ada kartu konfirmasi.
    for (const c of res.calls) {
      if (c.name === "buka_fitur" && FEATURE_LINKS.includes(String(c.args.fitur) as FeatureLink)) link = String(c.args.fitur) as FeatureLink;
    }
    // Hanya tombol fitur + teks sudah ada → tidak perlu putaran tambahan (hemat 1 permintaan).
    if (res.text && res.calls.every((c) => c.name === "buka_fitur")) {
      const g = guardReply(res.text);
      return { reply: g.text, ...meta(), ...(g.violation && { guarded: g.violation }) };
    }

    turns.push({ role: "model", text: res.text, calls: res.calls, raw: res.raw });
    const results: Extract<Turn, { role: "tool" }>["results"] = [];
    for (const call of res.calls) {
      const reply = (response: Record<string, unknown>) => results.push({ id: call.id, name: call.name, response });
      try {
        if (isWriteTool(call.name)) {
          const action = toWriteAction(call.name, call.args, today);
          // Tulis → kartu konfirmasi; hentikan loop (satu aksi per jawaban supaya kartunya jelas).
          const g = res.text ? guardReply(res.text) : { text: TEXT.confirmPrompt, violation: null };
          return { reply: g.text, pending: describeAction(action, today), ...meta(), ...(g.violation && { guarded: g.violation }) };
        }
        if (call.name === "buka_fitur") {
          const f = String(call.args.fitur) as FeatureLink;
          if (!FEATURE_LINKS.includes(f)) throw new ToolArgError("fitur tidak dikenal");
          link = f;
          reply({ ok: true, catatan: "Tombol fitur ditampilkan di bawah jawabanmu." });
          continue;
        }
        reply(await runReadTool(call.name, call.args, deps.store, today));
      } catch (e) {
        // Argumen salah → kembalikan ke model supaya ia bertanya ulang ke pengemudi.
        reply({ error: e instanceof ToolArgError ? e.message : "gagal mengambil data" });
      }
    }
    turns.push({ role: "tool", results });
  }
  return { reply: TEXT.tooManyRounds, ...(link && { link }) };
}

/** Dipanggil saat pengguna menekan Simpan di kartu konfirmasi. */
export async function confirmAction(
  action: unknown,
  deps: Pick<ChatDeps, "store" | "now" | "timeZone">,
): Promise<{ ok: true; message: string } | { ok: false; error: string }> {
  const today = localToday(deps.now ?? new Date(), deps.timeZone);
  let valid: WriteAction;
  try {
    if (!action || typeof action !== "object") throw new ToolArgError("aksi kosong");
    valid = revalidate(action as WriteAction, today);
  } catch (e) {
    return { ok: false, error: e instanceof ToolArgError ? e.message : "aksi tidak valid" };
  }
  await deps.store.apply(valid);
  return { ok: true, message: TEXT.saved };
}
