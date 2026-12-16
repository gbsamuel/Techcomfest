/**
 * Tool Kawan Waras: definisi (untuk Gemini), validasi argumen, eksekusi baca, dan usulan tulis.
 *
 * Prinsip:
 * - Angka SELALU dari tool, tidak dikarang model.
 * - Tool tulis TIDAK menyimpan apa pun: hanya menghasilkan kartu konfirmasi. Penyimpanan terjadi di
 *   `confirmAction` setelah pengguna menekan Simpan, dan argumennya divalidasi ulang di server.
 * - Tidak ada tool untuk pendapatan, penumpang, atau lokasi.
 */
import type { OrderLevel } from "@narik-waras/models";
import { TRIGGERS, type Trigger } from "@narik-waras/shared";
import { searchFaq } from "./faq";
import type {
  Clock,
  FeatureLink,
  KawanWarasStore,
  LocalDate,
  PendingAction,
  ToolDeclaration,
  WriteAction,
} from "./types";

// ---------------------------------------------------------------------------
// Waktu
// ---------------------------------------------------------------------------

/** Tanggal lokal hari ini di zona waktu pengguna (bawaan WIB). */
export function localToday(now: Date, timeZone = "Asia/Jakarta"): LocalDate {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function addDays(date: LocalDate, days: number): LocalDate {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return t.toISOString().slice(0, 10);
}

/** Batas mundur koreksi data lewat chat. [produk] — membatasi koreksi pada data yang masih diingat jelas. */
export const MAX_BACKFILL_DAYS = 7;

export class ToolArgError extends Error {}

function resolveDate(v: unknown, today: LocalDate, { allowFuture = false } = {}): LocalDate {
  const s = typeof v === "string" ? v.trim().toLowerCase() : "";
  let date: LocalDate;
  if (s === "" || s === "hari_ini" || s === "hari ini") date = today;
  else if (s === "kemarin") date = addDays(today, -1);
  else if (s === "besok") date = addDays(today, 1);
  else if (/^\d{4}-\d{2}-\d{2}$/.test(s)) date = s;
  else throw new ToolArgError(`tanggal tidak dikenali: ${String(v)}`);
  if (!allowFuture && date > today) throw new ToolArgError("tanggal di masa depan");
  if (date < addDays(today, -MAX_BACKFILL_DAYS)) throw new ToolArgError(`lebih dari ${MAX_BACKFILL_DAYS} hari lalu`);
  return date;
}

function clock(v: unknown, name: string): Clock {
  const m = typeof v === "string" ? /^(\d{1,2})[.:](\d{2})$/.exec(v.trim()) : null;
  if (!m) throw new ToolArgError(`${name} harus jam HH:MM`);
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) throw new ToolArgError(`${name} bukan jam yang valid`);
  return `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`;
}

const minutesOf = (c: Clock) => Number(c.slice(0, 2)) * 60 + Number(c.slice(3));

function range(args: Record<string, unknown>, maxHours: number): { start: Clock; end: Clock; minutes: number } {
  const start = clock(args.mulai, "mulai");
  const end = clock(args.selesai, "selesai");
  const minutes = minutesOf(end) - minutesOf(start);
  if (minutes <= 0) throw new ToolArgError("jam selesai harus setelah jam mulai (lewat tengah malam: catat per hari)");
  if (minutes > maxHours * 60) throw new ToolArgError(`rentang lebih dari ${maxHours} jam`);
  return { start, end, minutes };
}

const fmtDate = (d: LocalDate, today: LocalDate) =>
  d === today ? "hari ini" : d === addDays(today, -1) ? "kemarin" : d.split("-").reverse().join("/");
const fmtClock = (c: Clock) => c.replace(":", ".");
const fmtDur = (min: number) => (min < 60 ? `${min} menit` : `${Math.floor(min / 60)} jam${min % 60 ? ` ${min % 60} menit` : ""}`);

export const TRIGGER_TEXT: Record<Trigger, string> = {
  order_sepi: "order sepi",
  akun_anyep: "akun anyep",
  cemas_nunggu_order: "cemas nunggu order / cek aplikasi terus",
  pelanggan_marah: "pelanggan marah",
  macet_hujan: "macet/hujan",
  target_belum_tercapai: "target belum tercapai",
  utang: "utang",
  keluarga: "keluarga",
  badan_sakit: "badan sakit",
};
const MOOD_TEXT = ["", "tenang", "cukup tenang", "biasa", "agak tertekan", "sangat tertekan"] as const;
const ORDER_LEVELS: readonly OrderLevel[] = ["sedikit", "sedang", "banyak"];
export const FEATURE_LINKS: readonly FeatureLink[] = ["butuh_bantuan", "atasi_2_menit", "jeda_napas", "tes_reaksi", "jadwal", "profil"];

// ---------------------------------------------------------------------------
// Deklarasi (JSON Schema)
// ---------------------------------------------------------------------------

const TANGGAL = {
  type: "string",
  description: 'Tanggal: "hari_ini", "kemarin", atau YYYY-MM-DD. Kosongkan untuk hari ini.',
};
const JAM = (d: string) => ({ type: "string", description: `${d}, format HH:MM 24 jam (mis. 13:30).` });

export const TOOL_DECLARATIONS: ToolDeclaration[] = [
  // --- baca ---
  {
    name: "ringkasan_hari",
    description:
      "Ringkasan satu hari milik pengemudi: jam mulai/selesai, jam narik bersih, istirahat, tidur, kantuk, suasana hati, pemicu, indikator Tenaga & Pikiran, libur atau tidak.",
    parameters: { type: "object", properties: { tanggal: TANGGAL } },
  },
  {
    name: "ringkasan_minggu",
    description:
      "Ringkasan 7 hari terakhir: total jam narik, batas harian, hari narik & libur, libur terakhir, hari berturut-turut narik, rata-rata tidur, jumlah hari Tenaga/Pikiran hijau-kuning-merah.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "jadwal",
    description: "Jadwal Waras (narik, istirahat, tidur) beserta kalimat alasannya. Untuk pertanyaan 'kenapa jadwalku begini'.",
    parameters: {
      type: "object",
      properties: { tanggal: { type: "string", description: '"hari_ini" atau "besok".', enum: ["hari_ini", "besok"] } },
    },
  },
  {
    name: "prediksi_pikiran",
    description: "Perkiraan risiko pikiran berat besok (rendah/sedang/tinggi) dan faktor penyumbangnya. Ini perkiraan, bukan diagnosis.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "jam_sepi",
    description: "Jam-jam yang ditandai pengemudi sebagai biasanya sepi order, dan usulan perubahannya.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "bantuan_aplikasi",
    description:
      "Cari jawaban tentang cara kerja aplikasi Narik Waras (fitur, cara pakai, privasi, data apa yang disimpan). Pakai ini sebelum menjawab pertanyaan tentang aplikasi.",
    parameters: { type: "object", properties: { pertanyaan: { type: "string" } }, required: ["pertanyaan"] },
  },
  {
    name: "buka_fitur",
    description:
      "Tampilkan tombol untuk membuka fitur: butuh_bantuan (kontak bantuan), atasi_2_menit (langkah kecil saat pikiran berat), jeda_napas, tes_reaksi, jadwal, profil (ubah batas jam, jam berangkat, kontak).",
    parameters: {
      type: "object",
      properties: { fitur: { type: "string", enum: [...FEATURE_LINKS] } },
      required: ["fitur"],
    },
  },
  // --- tulis (menghasilkan kartu konfirmasi; belum menyimpan) ---
  {
    name: "catat_narik",
    description: "Catat/koreksi jam mulai dan selesai narik. Panggil hanya bila pengemudi menyebut kedua jam.",
    parameters: {
      type: "object",
      properties: { tanggal: TANGGAL, mulai: JAM("Jam mulai narik"), selesai: JAM("Jam selesai narik") },
      required: ["mulai", "selesai"],
    },
  },
  {
    name: "catat_istirahat",
    description: "Catat istirahat yang lupa dicatat dengan tombol Jeda.",
    parameters: {
      type: "object",
      properties: { tanggal: TANGGAL, mulai: JAM("Jam mulai istirahat"), selesai: JAM("Jam selesai istirahat") },
      required: ["mulai", "selesai"],
    },
  },
  {
    name: "catat_order",
    description:
      "Catat banyaknya order dalam rentang jam tertentu (untuk mengenali jam sepi). Isi 'jumlah' bila pengemudi menyebut angka, atau 'tingkat' (sedikit/sedang/banyak).",
    parameters: {
      type: "object",
      properties: {
        tanggal: TANGGAL,
        mulai: JAM("Awal rentang"),
        selesai: JAM("Akhir rentang"),
        jumlah: { type: "integer", description: "Banyak order (bukan uang)." },
        tingkat: { type: "string", enum: [...ORDER_LEVELS] },
      },
      required: ["mulai", "selesai"],
    },
  },
  {
    name: "ubah_jam_sepi",
    description: "Tambah atau hapus jam yang biasanya sepi. Jam ditulis sebagai angka 0–23 (jam awal tiap blok 1 jam).",
    parameters: {
      type: "object",
      properties: {
        tambah: { type: "array", items: { type: "integer" } },
        hapus: { type: "array", items: { type: "integer" } },
      },
    },
  },
  {
    name: "catat_libur",
    description: "Tandai satu hari sebagai libur (tidak narik).",
    parameters: { type: "object", properties: { tanggal: TANGGAL } },
  },
  {
    name: "catat_suasana_hati",
    description:
      "Catat suasana hati (1 tenang, 2 cukup tenang, 3 biasa, 4 agak tertekan, 5 sangat tertekan) dan/atau hal yang bikin kepikiran. Jangan menebak angka suasana hati bila pengemudi tidak jelas; cukup catat pemicunya.",
    parameters: {
      type: "object",
      properties: {
        tanggal: TANGGAL,
        suasana_hati: { type: "integer", minimum: 1, maximum: 5 },
        pemicu: { type: "array", items: { type: "string", enum: [...TRIGGERS] } },
      },
    },
  },
];

const WRITE_TOOLS = new Set(["catat_narik", "catat_istirahat", "catat_order", "ubah_jam_sepi", "catat_libur", "catat_suasana_hati"]);
export const isWriteTool = (name: string) => WRITE_TOOLS.has(name);

// ---------------------------------------------------------------------------
// Tulis: argumen → aksi tervalidasi → kartu konfirmasi
// ---------------------------------------------------------------------------

/** Ubah argumen tool tulis menjadi aksi tervalidasi. Melempar ToolArgError bila tidak valid. */
export function toWriteAction(name: string, args: Record<string, unknown>, today: LocalDate): WriteAction {
  switch (name) {
    case "catat_narik": {
      const r = range(args, 16);
      return { type: "catat_narik", date: resolveDate(args.tanggal, today), start: r.start, end: r.end };
    }
    case "catat_istirahat": {
      const r = range(args, 4);
      return { type: "catat_istirahat", date: resolveDate(args.tanggal, today), start: r.start, end: r.end };
    }
    case "catat_order": {
      const r = range(args, 6);
      const count = args.jumlah === undefined || args.jumlah === null ? null : Number(args.jumlah);
      if (count !== null && (!Number.isInteger(count) || count < 0 || count > 100)) throw new ToolArgError("jumlah order tidak masuk akal");
      const level = typeof args.tingkat === "string" && (ORDER_LEVELS as readonly string[]).includes(args.tingkat) ? (args.tingkat as OrderLevel) : null;
      if (count === null && level === null) throw new ToolArgError("isi jumlah atau tingkat order");
      return { type: "catat_order", date: resolveDate(args.tanggal, today), start: r.start, end: r.end, count, level };
    }
    case "ubah_jam_sepi": {
      const hours = (v: unknown) =>
        Array.isArray(v) ? [...new Set(v.map(Number))].filter((h) => Number.isInteger(h) && h >= 0 && h <= 23).sort((a, b) => a - b) : [];
      const add = hours(args.tambah);
      const remove = hours(args.hapus).filter((h) => !add.includes(h));
      if (!add.length && !remove.length) throw new ToolArgError("tidak ada jam yang diubah");
      return { type: "ubah_jam_sepi", add, remove };
    }
    case "catat_libur":
      return { type: "catat_libur", date: resolveDate(args.tanggal, today) };
    case "catat_suasana_hati": {
      const m = args.suasana_hati === undefined || args.suasana_hati === null ? null : Number(args.suasana_hati);
      if (m !== null && !(Number.isInteger(m) && m >= 1 && m <= 5)) throw new ToolArgError("suasana hati harus 1–5");
      const triggers = Array.isArray(args.pemicu)
        ? [...new Set(args.pemicu.filter((t): t is Trigger => (TRIGGERS as readonly unknown[]).includes(t)))]
        : [];
      if (m === null && !triggers.length) throw new ToolArgError("isi suasana hati atau pemicu");
      return { type: "catat_suasana_hati", date: resolveDate(args.tanggal, today), mood: m as 1 | 2 | 3 | 4 | 5 | null, triggers };
    }
    default:
      throw new ToolArgError(`tool tulis tidak dikenal: ${name}`);
  }
}

/** Validasi ulang aksi dari perangkat sebelum disimpan (jangan percaya isi kiriman klien). */
export function revalidate(action: WriteAction, today: LocalDate): WriteAction {
  const a = action as WriteAction & Record<string, unknown>;
  switch (a.type) {
    case "catat_narik":
    case "catat_istirahat":
      return toWriteAction(a.type, { tanggal: a.date, mulai: a.start, selesai: a.end }, today);
    case "catat_order":
      return toWriteAction(a.type, { tanggal: a.date, mulai: a.start, selesai: a.end, jumlah: a.count, tingkat: a.level }, today);
    case "ubah_jam_sepi":
      return toWriteAction(a.type, { tambah: a.add, hapus: a.remove }, today);
    case "catat_libur":
      return toWriteAction(a.type, { tanggal: a.date }, today);
    case "catat_suasana_hati":
      return toWriteAction(a.type, { tanggal: a.date, suasana_hati: a.mood, pemicu: a.triggers }, today);
    default:
      throw new ToolArgError("jenis aksi tidak dikenal");
  }
}

const hourRange = (h: number) => `${String(h).padStart(2, "0")}.00–${String(h + 1).padStart(2, "0")}.00`;

export function describeAction(action: WriteAction, today: LocalDate): PendingAction {
  switch (action.type) {
    case "catat_narik":
      return {
        action,
        title: "Catat jam narik",
        lines: [`Tanggal: ${fmtDate(action.date, today)}`, `Narik ${fmtClock(action.start)}–${fmtClock(action.end)} (${fmtDur(minutesOf(action.end) - minutesOf(action.start))})`],
      };
    case "catat_istirahat":
      return {
        action,
        title: "Catat istirahat",
        lines: [`Tanggal: ${fmtDate(action.date, today)}`, `Istirahat ${fmtClock(action.start)}–${fmtClock(action.end)} (${fmtDur(minutesOf(action.end) - minutesOf(action.start))})`],
      };
    case "catat_order":
      return {
        action,
        title: "Catat order",
        lines: [
          `Tanggal: ${fmtDate(action.date, today)}`,
          `Jam ${fmtClock(action.start)}–${fmtClock(action.end)}: ${action.count !== null ? `${action.count} order` : `order ${action.level}`}`,
        ],
      };
    case "ubah_jam_sepi":
      return {
        action,
        title: "Ubah jam sepi",
        lines: [
          ...(action.add.length ? [`Tambah: ${action.add.map(hourRange).join(", ")}`] : []),
          ...(action.remove.length ? [`Hapus: ${action.remove.map(hourRange).join(", ")}`] : []),
        ],
      };
    case "catat_libur":
      return { action, title: "Tandai libur", lines: [`${fmtDate(action.date, today)} libur, tidak narik`] };
    case "catat_suasana_hati":
      return {
        action,
        title: "Catat suasana hati",
        lines: [
          `Tanggal: ${fmtDate(action.date, today)}`,
          ...(action.mood !== null ? [`Suasana hati: ${MOOD_TEXT[action.mood]}`] : []),
          ...(action.triggers.length ? [`Yang bikin kepikiran: ${action.triggers.map((t) => TRIGGER_TEXT[t]).join(", ")}`] : []),
        ],
      };
  }
}

// ---------------------------------------------------------------------------
// Baca
// ---------------------------------------------------------------------------

/** Jalankan tool baca. Hasilnya dikirim ke model sebagai functionResponse. */
export async function runReadTool(
  name: string,
  args: Record<string, unknown>,
  store: KawanWarasStore,
  today: LocalDate,
): Promise<Record<string, unknown>> {
  switch (name) {
    case "ringkasan_hari": {
      const date = resolveDate(args.tanggal, today, { allowFuture: false });
      const d = await store.daySummary(date);
      return d ? { ...d } : { tidak_ada_data: true, tanggal: date };
    }
    case "ringkasan_minggu": {
      const w = await store.weekSummary(today);
      return w ? { ...w } : { tidak_ada_data: true };
    }
    case "jadwal": {
      const date = args.tanggal === "besok" ? addDays(today, 1) : today;
      const p = await store.plan(date);
      return p ? { ...p } : { tidak_ada_data: true, tanggal: date, catatan: "Jadwal dibuat setelah Cek Waras pagi / malam sebelumnya." };
    }
    case "prediksi_pikiran": {
      const p = await store.pikiran();
      return p ? { ...p, catatan: "perkiraan, bukan diagnosis" } : { tidak_ada_data: true };
    }
    case "jam_sepi":
      return { ...(await store.quietHours()) };
    case "bantuan_aplikasi": {
      const hits = searchFaq(String(args.pertanyaan ?? ""));
      return hits.length ? { jawaban: hits.map((h) => ({ topik: h.q, isi: h.a })) } : { tidak_ditemukan: true };
    }
    default:
      throw new ToolArgError(`tool tidak dikenal: ${name}`);
  }
}
