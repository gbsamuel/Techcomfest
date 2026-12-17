/**
 * KONTRAK DATA BERSAMA — DRAF dari A untuk disepakati dengan C (backend) dan dipakai B (frontend).
 *
 * Aturan:
 * - Nama field camelCase di TypeScript; C bebas memakai snake_case di Postgres, asal pemetaannya 1:1.
 * - Waktu disimpan sebagai ISO 8601 (timestamptz di Postgres) → di TS bertipe string.
 * - HANYA angka & pilihan. Tidak ada gambar wajah, rekaman suara, GPS, data penumpang, atau
 *   pendapatan (NARIK-WARAS-FINAL.md bag. 9).
 * - Setiap baris milik satu pengguna (userId) → wajib RLS: pengguna hanya bisa baca/tulis miliknya.
 */
import type { Chronotype, OrderLevel, PikiranLevel, PlanBlock, ReasonCode } from "@narik-waras/models";

export type IsoDateTime = string;
/** Tanggal lokal "YYYY-MM-DD". */
export type IsoDate = string;
export type Uuid = string;

// ---------------------------------------------------------------------------
// Pengaturan pengemudi (tabel driver_settings, 1 baris per pengguna)
// ---------------------------------------------------------------------------
export interface DriverSettings {
  userId: Uuid;
  /** Aplikasi ojol yang dipakai (label saja; tidak ada akun/integrasi). */
  apps: string[];
  /** Batas jam narik per hari; null = dimatikan. Bawaan 8. */
  dailyLimitHours: number | null;
  /** Jam mulai narik biasanya (jam desimal, mis. 6 = 06.00) — untuk pengingat pagi & jadwal. */
  usualStartHour: number;
  /** Jam yang ditandai sepi (0–23). Disimpan di tabel quiet_hours atau kolom array — pilih C. */
  quietHours: number[];
  /** Opsional, bawaan "menengah". */
  chronotype?: Chronotype;
  updatedAt: IsoDateTime;
}

// ---------------------------------------------------------------------------
// Narik (tabel shifts, breaks, block_logs)
// ---------------------------------------------------------------------------
export interface Shift {
  id: Uuid;
  userId: Uuid;
  startedAt: IsoDateTime;
  /** null = masih narik. */
  endedAt: IsoDateTime | null;
  /** Asal jam selesai: tombol Selesai / tebakan sistem / dikonfirmasi pengemudi / lewat Kawan Waras. */
  endedAtSource: "button" | "guessed" | "confirmed" | "chat" | null;
}

export interface Break {
  id: Uuid;
  shiftId: Uuid;
  startedAt: IsoDateTime;
  endedAt: IsoDateTime | null;
  /** KSS (1–9) yang dilaporkan saat istirahat, bila ada. */
  kss?: number | null;
  source: "button" | "asked" | "chat";
}

export interface BlockLogRow {
  id: Uuid;
  shiftId: Uuid;
  /** Jam mulai blok (0–23). */
  hour: number;
  /** Lama blok (jam). */
  hours: number;
  level?: OrderLevel | null;
  orders?: number | null;
  source: "jeda" | "chat";
}

// ---------------------------------------------------------------------------
// Cek Waras (tabel checkins) — 1 per pagi
// ---------------------------------------------------------------------------
export const TRIGGERS = [
  "order_sepi",
  "akun_anyep",
  "cemas_nunggu_order",
  "pelanggan_marah",
  "macet_hujan",
  "target_belum_tercapai",
  "utang",
  "keluarga",
  "badan_sakit",
] as const;
export type Trigger = (typeof TRIGGERS)[number];

export interface Checkin {
  id: Uuid;
  userId: Uuid;
  /** Waktu Cek Waras dibuka/selesai. */
  at: IsoDateTime;
  /** Karolinska Sleepiness Scale 1–9. */
  kss: number | null;
  /** 1 tenang · 2 cukup tenang · 3 biasa · 4 agak tertekan · 5 sangat tertekan; null = dilewati. */
  mood: 1 | 2 | 3 | 4 | 5 | null;
  /** Perkiraan tidur semalam (dari jam Selesai → jam Cek Waras), dikonfirmasi pengemudi. */
  sleepStart: IsoDateTime | null;
  sleepEnd: IsoDateTime | null;
  /** Durasi yang dilaporkan bila jam tidur dan bangun belum tercatat. */
  sleepHours?: number | null;
  sleepSource: "auto" | "confirmed" | "edited" | null;
  /** Kemarin terasa berat/ringan (opsional). */
  yesterday: "berat" | "ringan" | null;
  triggers: Trigger[];
  /** Jenis input saat Tes Reaksi (garis dasar per perangkat). */
  deviceKind?: "touch" | "mouse" | "pen" | "keyboard" | "unknown";
}

// ---------------------------------------------------------------------------
// Hasil tes (tabel pvt_results, eye_metrics) — angka saja
// ---------------------------------------------------------------------------
export interface PvtResultRow {
  id: Uuid;
  userId: Uuid;
  checkinId: Uuid | null;
  startedAt: IsoDateTime;
  durationMs: number;
  deviceKind: "touch" | "mouse" | "pen" | "keyboard" | "unknown";
  stimulusCount: number;
  validCount: number;
  lapses: number;
  falseStarts: number;
  medianRtMs: number | null;
  meanResponseSpeed: number | null;
  performanceScore: number | null;
  timingFallbacks: number;
  stimulusPlacement: "center" | "random";
}

export interface EyeMetricsRow {
  id: Uuid;
  userId: Uuid;
  checkinId: Uuid | null;
  /** Salinan field EyeMetrics dari @narik-waras/models (simpan semua angkanya; JSON boleh). */
  quality: "ok" | "poor" | "insufficient";
  durationMs: number;
  perclos: number | null;
  meanClosure: number | null;
  lowEyelidRatio: number | null;
  droopyRatio: number | null;
  blinkCount: number;
  meanBlinkMs: number | null;
  longBlinkCount: number;
  longClosureCount: number;
  /** Lama mata menyayu di tengah tes (ms); null = sesi terlalu pendek untuk dinilai. */
  menyayuMs: number | null;
  yawnCount: number;
  nodCount: number;
  effectiveFps: number;
  /** Hasil Skor Lelah Mata saat itu (untuk riwayat). */
  fatigueLevel: "tidak_ada_tanda" | "agak_lelah" | "lelah" | "tidak_terbaca";
  createdAt: IsoDateTime;
}

// ---------------------------------------------------------------------------
// Jadwal (tabel plans)
// ---------------------------------------------------------------------------
export interface PlanRow {
  id: Uuid;
  userId: Uuid;
  date: IsoDate;
  /** Blok jadwal (JSON). Waktu dalam ISO. */
  blocks: Array<Omit<PlanBlock, "start" | "end"> & { start: IsoDateTime; end: IsoDateTime }>;
  reasons: ReasonCode[];
  capHours: number;
  /** auto = dari penyusun jadwal · edited = digeser pengemudi (sudah lolos validatePlan). */
  source: "auto" | "edited";
  /** Masukan saat jadwal dibuat (untuk penjelasan & audit). */
  pikiran: PikiranLevel | null;
  prediksiPikiranTinggi: boolean;
  createdAt: IsoDateTime;
}

// ---------------------------------------------------------------------------
// Pikiran (tabel tenaga_pikiran / pikiran_predictions)
// ---------------------------------------------------------------------------
export interface PikiranPredictionRow {
  id: Uuid;
  userId: Uuid;
  /** Hari yang diprediksi (besok). */
  forDate: IsoDate;
  level: "rendah" | "sedang" | "tinggi";
  /** Peluang (hanya metode model). */
  probability: number | null;
  method: "aturan" | "model";
  factors: string[];
  createdAt: IsoDateTime;
}

// ---------------------------------------------------------------------------
// PHQ-4, notifikasi, Atasi 2 Menit (ditambahkan 11 Des)
// ---------------------------------------------------------------------------

/** Hasil "Cek pikiran 1 menit" (PHQ-4). DATA KESEHATAN SENSITIF: RLS ketat, hanya pemilik; ikut terhapus saat hapus akun. */
export interface Phq4ResultRow {
  id: Uuid;
  userId: Uuid;
  takenAt: IsoDateTime;
  /** 4 jawaban 0–3 (urutan PHQ4_ITEMS: cemas_1, cemas_2, depresi_1, depresi_2). */
  answers: [number, number, number, number];
  anxiety: number;
  depression: number;
  /** Dari `scorePhq4`. */
  outcome: "lanjut" | "tidak_menonjol";
}

/** Log notifikasi terkirim — untuk aturan "tiap jenis sekali per hari" (`NotificationState.sentToday`). */
export interface NotificationLogRow {
  id: Uuid;
  userId: Uuid;
  /** Tanggal lokal pengemudi. */
  date: IsoDate;
  type: "cek_waras" | "pra_istirahat" | "istirahat_4_jam" | "pra_batas" | "jam_tidur";
  sentAt: IsoDateTime;
}

/** Langkah Atasi 2 Menit yang dipilih + jawaban "membantu?" besok paginya (COPING_FOLLOWUP). */
export interface CopingChoiceRow {
  id: Uuid;
  userId: Uuid;
  date: IsoDate;
  trigger: Trigger;
  /** id dari COPING_STEPS (mis. "napas", "offline"). */
  stepId: string;
  /** Bila dijadwalkan ke istirahat tertentu. */
  scheduledAt: IsoDateTime | null;
  /** Jawaban besok: null = belum ditanya / dilewati. */
  helpful: "Membantu" | "Sedikit" | "Nggak" | "Nggak sempat" | null;
}
