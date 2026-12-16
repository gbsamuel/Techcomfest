/**
 * Hemat kuota Gemini (uji 11 Des: kuota harian gratis gemini-3.8-flash habis setelah ±15–20 permintaan).
 *
 * 1. Retrieval lokal → `buildContext`: data pengemudi (hari ini, minggu ini, jadwal hari ini, prediksi,
 *    jam sepi) + FAQ yang relevan diambil DI SERVER lalu diselipkan ke prompt. Model langsung menjawab
 *    dalam 1 permintaan, tanpa memanggil tool baca dulu (sebelumnya 2 permintaan). Tanpa embedding/API.
 * 2. Jawaban lokal → `localAnswer`: pertanyaan cara kerja aplikasi & strategi pendapatan dijawab dari teks
 *    tim, 0 permintaan.
 * 3. Mode dasar → `basicMode`: saat Gemini tidak tersedia, kalimat umum tetap dipahami dengan aturan
 *    lokal (catat istirahat/narik/order/libur, tanya jam narik/tidur/jadwal, FAQ).
 */
import { searchFaq, FAQ } from "./faq";
import { ToolArgError, addDays, describeAction, toWriteAction } from "./tools";
import type { ChatReply, KawanWarasStore, LocalDate, WriteAction } from "./types";

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
const num = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");
const clock = (c: string) => c.replace(":", ".");

// ---------------------------------------------------------------------------
// 1. Retrieval lokal
// ---------------------------------------------------------------------------

/** Blok konteks untuk system prompt. Gagal mengambil satu bagian → bagian itu dilewati. */
export async function buildContext(store: KawanWarasStore, today: LocalDate, question: string): Promise<string> {
  const [day, week, plan, pikiran, quiet] = await Promise.allSettled([
    store.daySummary(today),
    store.weekSummary(today),
    store.plan(today),
    store.pikiran(),
    store.quietHours(),
  ]);
  const val = <T,>(r: PromiseSettledResult<T>, empty: string) => (r.status === "fulfilled" ? (r.value ?? empty) : "gagal diambil");
  const data = {
    hari_ini: val(day, "belum ada catatan"),
    tujuh_hari_terakhir: val(week, "belum ada catatan"),
    jadwal_hari_ini: val(plan, "belum dibuat"),
    prediksi_pikiran_besok: val(pikiran, "belum ada"),
    jam_sepi: val(quiet, "belum ditandai"),
  };
  const faq = searchFaq(question);
  return (
    `\n\nDATA PENGEMUDI (sudah diambil dari aplikasi; pakai ini untuk menjawab, jangan panggil tool untuk data yang sudah ada di sini):\n${JSON.stringify(data)}` +
    (faq.length ? `\n\nPENGETAHUAN APLIKASI yang relevan:\n${faq.map((f) => `- ${f.q} ${f.a}`).join("\n")}` : "")
  );
}

// ---------------------------------------------------------------------------
// 2. Jawaban lokal (0 permintaan)
// ---------------------------------------------------------------------------

export const MONEY_REFUSAL =
  "Pendapatan nggak aku catat ya, aku fokus ke badan dan pikiranmu. Kalau lagi kepikiran soal target atau uang, ceritain aja, atau coba Atasi 2 Menit.";

/** Strategi menaikkan pendapatan/order (bukan curhat soal uang — itu tetap ke Gemini supaya ditanggapi hangat). */
const MONEY_STRATEGY = /\b(pendapatan|penghasilan|cuan|orderan|argo|tarif)\w*\b.{0,25}\b(naik|nambah|banyak|gede|besar|gacor)|\b(tips|cara|strategi|biar|supaya)\b.{0,25}\b(gacor|banyak order|pendapatan|penghasilan|cuan)/;

/** Bertanya tentang APLIKASI (bukan datanya sendiri). */
const APP_QUESTION = /\b(apa itu|itu apa|itu buat apa|buat apa|gunanya|fungsinya|gimana cara|bagaimana cara|cara (pakai|ubah|ganti|kerja)|kerjanya|nyimpen|menyimpan|disimpan|dicatat|dikirim|dihitung dari)\b/;
const ABOUT_OWN_DATA = /\b(aku|ku|saya)\b.{0,20}\b(berapa|kapan|udah|sudah)\b|\bberapa jam\b/;

export function localAnswer(text: string): ChatReply | null {
  const t = norm(text);
  if (MONEY_STRATEGY.test(t)) return { reply: MONEY_REFUSAL, local: true, link: "atasi_2_menit" };
  if (APP_QUESTION.test(t) && !ABOUT_OWN_DATA.test(t)) {
    const hit = searchFaq(t, 1)[0];
    if (hit) return { reply: hit.a, local: true };
  }
  return null;
}

// ---------------------------------------------------------------------------
// 3. Mode dasar (Gemini tidak tersedia)
// ---------------------------------------------------------------------------

const TIME = String.raw`(?:jam\s*)?(\d{1,2})(?:[.:](\d{2}))?\s*(pagi|siang|sore|malam)?`;
const RANGE = new RegExp(String.raw`${TIME}\s*(?:-|–|sampai|sampe|s\/d|hingga|ke)\s*${TIME}`);

function to24(h: number, period: string | undefined): number {
  if (period === "sore" || period === "malam") return h < 12 ? h + 12 : h;
  if (period === "siang") return h >= 1 && h <= 5 ? h + 12 : h;
  return h;
}

/** "jam 7 sampe 9 pagi", "12.00-12.45", "jam 2–3 siang" → {mulai, selesai} "HH:MM". */
export function parseTimeRange(text: string): { mulai: string; selesai: string } | null {
  const m = RANGE.exec(norm(text));
  if (!m) return null;
  const [, h1, m1, p1, h2, m2, p2] = m;
  const hhmm = (h: number, mm: string | undefined) => `${String(h).padStart(2, "0")}:${mm ?? "00"}`;
  const end = to24(Number(h2), p2);
  let start = to24(Number(h1), p1 ?? p2);
  if (!p1 && p2 && start > end) start = Number(h1); // "jam 11 sampai 2 siang"
  return { mulai: hhmm(start, m1), selesai: hhmm(end, m2) };
}

export const BASIC_TEXT = {
  prefix: "(Mode dasar) ",
  help:
    "Kawan Waras lagi pakai mode dasar, AI-nya sedang istirahat. Aku masih bisa: catat istirahat/narik/order (mis. \"tadi istirahat 12.00-12.45\"), jawab jam narik, tidur, dan jadwal, serta pertanyaan soal aplikasi. Semua tombol di aplikasi tetap bisa dipakai.",
};

function writeIntent(t: string, today: LocalDate): WriteAction | null {
  const tanggal = /\bkemarin\b/.test(t) ? "kemarin" : "hari_ini";
  const r = parseTimeRange(t);
  try {
    if (r && /\b(istirahat|rehat|ngaso|jeda)\b/.test(t)) return toWriteAction("catat_istirahat", { tanggal, ...r }, today);
    const count = /(\d+)\s*order/.exec(t);
    if (r && count) return toWriteAction("catat_order", { tanggal, ...r, jumlah: Number(count[1]) }, today);
    if (r && /\b(narik|kerja|mulai|online)\b/.test(t)) return toWriteAction("catat_narik", { tanggal, ...r }, today);
    if (/\blibur\b/.test(t) && !/\?|kapan|terakhir/.test(t)) return toWriteAction("catat_libur", { tanggal }, today);
  } catch (e) {
    if (!(e instanceof ToolArgError)) throw e;
  }
  return null;
}

export async function basicMode(text: string, store: KawanWarasStore, today: LocalDate): Promise<ChatReply> {
  const t = norm(text);
  const P = BASIC_TEXT.prefix;
  const done = (reply: string, extra: Partial<ChatReply> = {}): ChatReply => ({ reply: P + reply, basic: true, ...extra });

  const action = writeIntent(t, today);
  if (action) return done("Cek dulu ya, sudah benar? Tekan Simpan kalau sudah.", { pending: describeAction(action, today) });

  try {
    if (/\b(minggu ini|seminggu|7 hari)\b/.test(t)) {
      const w = await store.weekSummary(today);
      if (!w) return done("Belum ada catatan 7 hari terakhir.");
      return done(
        `7 hari terakhir kamu narik ${num(w.workedHours)} jam, libur ${w.daysOff} hari${w.consecutiveWorkDays >= 6 ? `, dan sudah ${w.consecutiveWorkDays} hari berturut-turut narik` : ""}.` +
          (w.avgSleepHours !== null ? ` Rata-rata tidurmu ${num(w.avgSleepHours)} jam.` : ""),
      );
    }
    if (/\bjadwal|pulang jam|istirahat jam|disuruh/.test(t)) {
      const date = /\bbesok\b/.test(t) ? addDays(today, 1) : today;
      const p = await store.plan(date);
      if (!p) return done("Jadwalnya belum dibuat. Jadwal muncul setelah Cek Waras pagi.", { link: "jadwal" });
      const blocks = p.blocks.map((b) => `${b.kind} ${clock(b.start)}–${clock(b.end)}`).join(", ");
      return done(`${blocks}. ${p.lines.slice(0, 2).join(" ")}`, { link: "jadwal" });
    }
    if (/\btidur/.test(t)) {
      const d = await store.daySummary(today);
      return done(d?.sleepHours != null ? `Semalam kamu tercatat tidur ${num(d.sleepHours)} jam.` : "Tidur semalam belum tercatat. Isi lewat Cek Waras ya.");
    }
    if (/\b(narik|kerja)/.test(t) && /\b(berapa|udah|sudah)\b/.test(t)) {
      const d = await store.daySummary(today);
      if (!d) return done("Hari ini belum ada catatan narik.");
      return done(`Hari ini kamu sudah narik ${num(d.workedHours)} jam${d.breaks.length ? `, istirahat ${d.breaks.reduce((a, b) => a + b.minutes, 0)} menit` : ", belum ada istirahat tercatat"}.`);
    }
  } catch {
    return done(BASIC_TEXT.help);
  }

  const hit = searchFaq(t, 1)[0];
  if (hit) return done(hit.a);
  return done(BASIC_TEXT.help);
}

/** Untuk uji: memastikan FAQ tidak kosong. */
export const FAQ_SIZE = FAQ.length;
