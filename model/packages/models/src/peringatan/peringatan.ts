/**
 * PERINGATAN WARAS — kapan notifikasi dikirim (NARIK-WARAS-FINAL.md bag. 8). Logika murni:
 * C memanggil `dueNotifications` dari job/cron Web Push; B memakai `planNotifications` untuk tampilan.
 *
 * Dasar:
 *  - Istirahat wajib setelah 4 jam mengemudi berturut-turut, paling singkat ½ jam → istirahat < 30 menit
 *    tidak menghitung ulang 4 jam [uuLlaj90 ayat 3].
 *  - Batas harian bawaan 8 jam (pengemudi boleh menurunkan di Profil; aplikasi tidak menaikkan) [uuLlaj90 ayat 2].
 *  - Jam tidur dari Jadwal Waras (tidur ≥ 7 jam sebelum mulai besok) [watson2015].
 *  - Notifikasi HANYA memberi tahu: tanpa pertanyaan, tanpa tombol aksi — konsentrasi penuh saat mengemudi
 *    [uuLlaj106].
 *  - Tiap jenis dikirim paling banyak SEKALI per hari. Ini membuat jumlahnya terbatas dengan sendirinya
 *    (≤ 3 saat narik, ≤ 5 per hari) tanpa angka batas tambahan; notifikasi sedikit & dapat diduga lebih baik
 *    untuk stres [fitz2019].
 *  - Setelah Selesai (Pulang Tenang) tidak ada notifikasi kecuali jam tidur [produk].
 *  - Jeda peringatan dini (30 menit sebelum 4 jam / batas; 15 menit sebelum jam berangkat) = KEPUTUSAN PRODUK
 *    [produk], bukan angka ilmiah — memberi waktu mencari tempat berhenti. Bisa diubah tim.
 */
import type { SourceKey } from "../umum/sumber";

export type NotificationType = "cek_waras" | "pra_istirahat" | "istirahat_4_jam" | "pra_batas" | "jam_tidur";

export const NOTIFICATION_RULES = Object.freeze({
  maxContinuousMinutes: { value: 240, source: ["uuLlaj90"] as SourceKey[] },
  minBreakMinutes: { value: 30, source: ["uuLlaj90"] as SourceKey[] },
  defaultDailyLimitHours: { value: 8, source: ["uuLlaj90"] as SourceKey[] },
  /** Peringatan dini sebelum 4 jam & sebelum batas harian. KEPUTUSAN PRODUK. */
  warnLeadMinutes: { value: 30, source: ["produk"] as SourceKey[] },
  /** Pengingat Cek Waras sebelum jam berangkat biasa. KEPUTUSAN PRODUK. */
  checkinLeadMinutes: { value: 15, source: ["produk"] as SourceKey[] },
});

/** Teks dari bag. 8: pemberitahuan saja, tanpa pertanyaan & tombol [uuLlaj106]. */
export const NOTIFICATION_TEXT: Record<NotificationType, (ctx: { tomorrowStart?: string }) => string> = {
  cek_waras: () => "Cek Waras dulu sebelum narik.",
  pra_istirahat: () => "30 menit lagi waktunya istirahat. Mulai cari tempat berhenti.",
  istirahat_4_jam: () => "Sudah 4 jam sejak mulai. Kalau belum istirahat, cari tempat berhenti ya. Kalau tadi sudah, catat pas buka aplikasi.",
  pra_batas: () => "30 menit lagi waktunya pulang.",
  jam_tidur: ({ tomorrowStart }) => `Waktunya istirahat malam${tomorrowStart ? `, besok mulai jam ${tomorrowStart}` : ""}.`,
};

export interface NotificationState {
  /** Jam berangkat biasa hari ini (untuk pengingat Cek Waras), atau null. */
  usualStart: Date | null;
  /** Cek Waras hari ini sudah diisi? */
  checkinDone: boolean;
  /** Narik hari ini: mulai & selesai (null = masih narik). */
  shift: { start: Date; end: Date | null } | null;
  /** Istirahat hari ini (yang sedang berjalan: end = null). */
  breaks: Array<{ start: Date; end: Date | null }>;
  /** Batas harian pengemudi (jam); null = bawaan 8 jam. Tidak pernah dinaikkan oleh aplikasi. */
  dailyLimitHours: number | null;
  /** Jam tidur yang disarankan Jadwal Waras & jam mulai besok ("06.00"). */
  bedtime: Date | null;
  tomorrowStart?: string;
  /** Jenis yang SUDAH terkirim hari ini. */
  sentToday: NotificationType[];
}

export interface PlannedNotification {
  type: NotificationType;
  at: Date;
  text: string;
  sources: SourceKey[];
}

const MIN = 60_000;

/** Menit narik bersih sejak istirahat sah terakhir (≥ 30 menit) sampai `now`; istirahat pendek tidak dihitung narik. */
export function continuousDrivingMinutes(state: NotificationState, now: Date): number {
  if (!state.shift) return 0;
  const R = NOTIFICATION_RULES;
  const ended = state.breaks.filter((b) => b.end && b.end <= now).sort((a, b) => +a.start - +b.start);
  let from = state.shift.start;
  for (const b of ended) if ((+b.end! - +b.start) / MIN >= R.minBreakMinutes.value) from = b.end!;
  const until = state.shift.end && state.shift.end < now ? state.shift.end : now;
  let minutes = Math.max(0, (+until - +from) / MIN);
  for (const b of state.breaks) {
    if (b.start < from) continue;
    const e = b.end && b.end < until ? b.end : until;
    if (e > b.start) minutes -= (+e - +b.start) / MIN; // istirahat pendek bukan waktu mengemudi
  }
  return Math.max(0, minutes);
}

/** Menit narik bersih hari ini sampai `now`. */
export function workedMinutesToday(state: NotificationState, now: Date): number {
  if (!state.shift) return 0;
  const until = state.shift.end && state.shift.end < now ? state.shift.end : now;
  let minutes = Math.max(0, (+until - +state.shift.start) / MIN);
  for (const b of state.breaks) {
    const e = b.end && b.end < until ? b.end : until;
    if (e > b.start) minutes -= (+e - +b.start) / MIN;
  }
  return Math.max(0, minutes);
}

/**
 * Rencana notifikasi hari ini dengan jam kirimnya, dengan anggapan pengemudi terus narik tanpa istirahat lagi
 * sejak `now` (dihitung ulang setiap kali ada Jeda/Lanjut).
 */
export function planNotifications(state: NotificationState, now: Date): PlannedNotification[] {
  const R = NOTIFICATION_RULES;
  const out: PlannedNotification[] = [];
  const sent = new Set(state.sentToday);
  const add = (type: NotificationType, at: Date, sources: SourceKey[]) => {
    if (!sent.has(type)) out.push({ type, at, text: NOTIFICATION_TEXT[type]({ tomorrowStart: state.tomorrowStart }), sources });
  };
  const finished = !!state.shift?.end;
  const onBreak = state.breaks.some((b) => b.end === null);

  if (!state.checkinDone && !state.shift && state.usualStart) {
    add("cek_waras", new Date(+state.usualStart - R.checkinLeadMinutes.value * MIN), R.checkinLeadMinutes.source);
  }
  if (state.shift && !finished && !onBreak) {
    const cont = continuousDrivingMinutes(state, now);
    const toBreak = R.maxContinuousMinutes.value - cont;
    add("pra_istirahat", new Date(+now + (toBreak - R.warnLeadMinutes.value) * MIN), [...R.maxContinuousMinutes.source, ...R.warnLeadMinutes.source]);
    add("istirahat_4_jam", new Date(+now + toBreak * MIN), [...R.maxContinuousMinutes.source, ...R.minBreakMinutes.source]);
    const limitMin = (state.dailyLimitHours ?? R.defaultDailyLimitHours.value) * 60;
    const toLimit = limitMin - workedMinutesToday(state, now);
    add("pra_batas", new Date(+now + (toLimit - R.warnLeadMinutes.value) * MIN), [...R.defaultDailyLimitHours.source, ...R.warnLeadMinutes.source]);
  }
  if (state.bedtime) add("jam_tidur", state.bedtime, ["watson2015"]);
  return out.sort((a, b) => +a.at - +b.at);
}

/** Yang harus dikirim SEKARANG (jamnya sudah lewat & belum terkirim). Tetap sekali per jenis per hari. */
export function dueNotifications(state: NotificationState, now: Date): PlannedNotification[] {
  return planNotifications(state, now).filter((n) => n.at <= now);
}
