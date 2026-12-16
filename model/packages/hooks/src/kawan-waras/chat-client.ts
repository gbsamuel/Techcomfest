/**
 * Klien chat Kawan Waras (di perangkat). Logika murni → bisa diuji tanpa React.
 * - Cek krisis LOKAL sebelum apa pun dikirim (lapis pertama).
 * - Riwayat hanya di perangkat; server tidak menyimpan chat.
 * - Yang dikirim ke server hanya {role, text}; kartu/tautan tidak ikut.
 */
import { CRISIS_RESPONSE, detectCrisis } from "@narik-waras/models";
import type { ChatReply, PendingAction } from "@narik-waras/kawan-waras";

export interface ChatEntry {
  role: "user" | "model";
  text: string;
  at: number;
  pending?: PendingAction & { status: "menunggu" | "tersimpan" | "batal" | "gagal" };
  link?: ChatReply["link"];
  crisis?: boolean;
  unavailable?: boolean;
  /** Dijawab aturan lokal (Gemini tidak tersedia) → tampilkan label "Mode dasar". */
  basic?: boolean;
}

export interface ChatClientOptions {
  endpoint?: string;
  fetch?: typeof fetch;
  now?: () => number;
}

/** Riwayat yang disimpan di perangkat. [teknis] */
export const MAX_STORED_ENTRIES = 50;

const OFFLINE = "Kawan Waras lagi nggak bisa dihubungi. Semua tombol di aplikasi tetap bisa dipakai ya.";

/** Kirim satu pesan; kembalikan riwayat baru (tidak mengubah `history`). */
export async function sendChat(history: readonly ChatEntry[], text: string, o: ChatClientOptions = {}): Promise<ChatEntry[]> {
  const now = o.now ?? Date.now;
  const t = text.trim();
  if (!t) return [...history];
  const withUser: ChatEntry[] = [...history, { role: "user", text: t, at: now() }];

  if (detectCrisis(t).crisis) {
    return trim([...withUser, { role: "model", text: CRISIS_RESPONSE.text, at: now(), crisis: true, link: "butuh_bantuan" }]);
  }

  let reply: ChatReply;
  try {
    const res = await (o.fetch ?? fetch)(o.endpoint ?? "/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ messages: withUser.map(({ role, text }) => ({ role, text })) }),
    });
    if (!res.ok) throw new Error(String(res.status));
    reply = (await res.json()) as ChatReply;
  } catch {
    reply = { reply: OFFLINE, unavailable: true };
  }
  return trim([
    ...withUser,
    {
      role: "model",
      text: reply.reply,
      at: now(),
      ...(reply.pending && { pending: { ...reply.pending, status: "menunggu" as const } }),
      ...(reply.link && { link: reply.link }),
      ...(reply.crisis && { crisis: true }),
      ...(reply.unavailable && { unavailable: true }),
      ...(reply.basic && { basic: true }),
    },
  ]);
}

/** Tombol Simpan pada kartu ke-`index`. */
export async function confirmChat(history: readonly ChatEntry[], index: number, o: ChatClientOptions = {}): Promise<ChatEntry[]> {
  const entry = history[index];
  if (!entry?.pending || entry.pending.status !== "menunggu") return [...history];
  let status: "tersimpan" | "gagal" = "gagal";
  try {
    const res = await (o.fetch ?? fetch)(`${o.endpoint ?? "/api/chat"}/confirm`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: entry.pending.action }),
    });
    status = res.ok && ((await res.json()) as { ok?: boolean }).ok ? "tersimpan" : "gagal";
  } catch {
    status = "gagal";
  }
  return history.map((e, i) => (i === index ? { ...e, pending: { ...e.pending!, status } } : e));
}

/** Tombol Batal pada kartu ke-`index`. (Ubah = B membuka formulir dengan isi kartu.) */
export function cancelChat(history: readonly ChatEntry[], index: number): ChatEntry[] {
  return history.map((e, i) => (i === index && e.pending?.status === "menunggu" ? { ...e, pending: { ...e.pending, status: "batal" } } : e));
}

const trim = (h: ChatEntry[]) => h.slice(-MAX_STORED_ENTRIES);
