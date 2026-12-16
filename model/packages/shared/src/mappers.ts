/**
 * Pemetaan data tersimpan (baris tabel C) → masukan model (A) → baris jadwal untuk disimpan.
 * Fungsi murni: tidak menyentuh database. C memanggilnya di API/job; B memakainya lewat hook.
 */
import {
  calibrationFromCheckin,
  pikiranIndicator,
  predictPikiranTomorrow,
  type BlockLog,
  type DailyRecord,
  type PikiranIndicator,
  type PikiranPrediction,
  type PikiranLevel,
  type Plan,
  type PlanInput,
  type SleepEpisode,
} from "@narik-waras/models";
import type { BlockLogRow, Break, Checkin, DriverSettings, IsoDate, PlanRow, Shift, Uuid } from "./types";

const HOUR = 3_600_000;

/** Tanggal lokal "YYYY-MM-DD" dari Date/ISO. */
export function localDate(d: Date | string): IsoDate {
  const x = typeof d === "string" ? new Date(d) : d;
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
}

/**
 * Perkiraan tidur semalam = jam Selesai narik terakhir → jam Cek Waras (bag. 7.1), untuk ditanyakan
 * "Semalam tidur sekitar 22.30–05.30, benar?". Mengembalikan null bila tidak masuk akal
 * (< 2 jam atau > 16 jam) → tanyakan manual. [produk: batas validasi isian, bukan klaim ilmiah]
 */
export function estimateSleep(lastShiftEnd: string | null, checkinAt: string): { start: string; end: string } | null {
  if (!lastShiftEnd) return null;
  const hours = (+new Date(checkinAt) - +new Date(lastShiftEnd)) / HOUR;
  if (hours < 2 || hours > 16) return null;
  return { start: lastShiftEnd, end: checkinAt };
}

/** Episode tidur dari Cek Waras yang punya jam tidur. */
export function sleepsFromCheckins(checkins: readonly Checkin[]): SleepEpisode[] {
  return checkins
    .filter((c) => c.sleepStart && c.sleepEnd && +new Date(c.sleepEnd) > +new Date(c.sleepStart))
    .map((c) => ({ start: new Date(c.sleepStart!), end: new Date(c.sleepEnd!) }))
    .sort((a, b) => +a.start - +b.start);
}

/**
 * Lama tidur BIASA = median lama tidur dari catatan Cek Waras (`days` hari terakhir). null bila belum ada catatan.
 * Median dipakai karena tahan terhadap satu-dua malam yang tidak biasa.
 */
export function usualSleepHours(checkins: readonly Checkin[], today: Date, days = 14): number | null {
  const from = +today - days * 24 * HOUR;
  const v = sleepsFromCheckins(checkins)
    .filter((e) => +e.end >= from && +e.end <= +today)
    .map((e) => (+e.end - +e.start) / HOUR)
    .sort((a, b) => a - b);
  if (!v.length) return null;
  const m = v.length / 2;
  return v.length % 2 ? v[Math.floor(m)]! : (v[m - 1]! + v[m]!) / 2;
}

/** Jam narik bersih per tanggal lokal (durasi shift − istirahat). Shift yang belum selesai diabaikan. */
export function workedHoursByDay(shifts: readonly Shift[], breaks: readonly Break[]): Map<IsoDate, number> {
  const out = new Map<IsoDate, number>();
  for (const s of shifts) {
    if (!s.endedAt) continue;
    const dur = (+new Date(s.endedAt) - +new Date(s.startedAt)) / HOUR;
    const brk = breaks
      .filter((b) => b.shiftId === s.id && b.endedAt)
      .reduce((a, b) => a + (+new Date(b.endedAt!) - +new Date(b.startedAt)) / HOUR, 0);
    const day = localDate(s.startedAt);
    out.set(day, (out.get(day) ?? 0) + Math.max(0, dur - brk));
  }
  return out;
}

/**
 * Rata-rata jam narik per hari kerja dalam `days` hari terakhir (tidak termasuk hari ini).
 * null bila hari kerja < `minDays` → jadwal memakai batas harian saja. [produk: minDays = 3 agar rata-rata tidak
 * ditentukan 1–2 hari saja]
 */
export function usualWorkHours(
  shifts: readonly Shift[],
  breaks: readonly Break[],
  today: Date,
  days = 14,
  minDays = 3,
): number | null {
  const byDay = workedHoursByDay(shifts, breaks);
  const vals: number[] = [];
  for (let i = 1; i <= days; i++) {
    const d = localDate(new Date(+today - i * 24 * HOUR));
    const h = byDay.get(d);
    if (h && h > 0) vals.push(h);
  }
  if (vals.length < minDays) return null;
  return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 2) / 2; // dibulatkan ke 0,5 jam
}

/** Hari berturut-turut narik (mundur dari kemarin). */
export function consecutiveWorkDays(shifts: readonly Shift[], today: Date): number {
  const worked = new Set(shifts.map((s) => localDate(s.startedAt)));
  let n = 0;
  for (let i = 1; i <= 60; i++) {
    if (worked.has(localDate(new Date(+today - i * 24 * HOUR)))) n++;
    else break;
  }
  return n;
}

export function blockLogsToModel(rows: readonly BlockLogRow[]): BlockLog[] {
  return rows.map((r) => ({ hour: r.hour, hours: r.hours, level: r.level ?? null, orders: r.orders ?? null }));
}

/**
 * Riwayat harian untuk Prediksi Pikiran, dari `from` sampai `to` (tanggal lokal, inklusif).
 * Hari tanpa Cek Waras tetap ada (mood null); hari tanpa shift = libur (0 jam) bila ada Cek Waras
 * atau hari kerja lain di sekitarnya; tanpa data apa pun = null.
 */
export function dailyRecordsFrom(src: {
  checkins: readonly Checkin[];
  shifts: readonly Shift[];
  breaks: readonly Break[];
  from: Date;
  to: Date;
}): DailyRecord[] {
  const worked = workedHoursByDay(src.shifts, src.breaks);
  const byDay = new Map(src.checkins.map((c) => [localDate(c.at), c] as const));
  const out: DailyRecord[] = [];
  let consecutive = 0;
  const start = new Date(src.from.getFullYear(), src.from.getMonth(), src.from.getDate());
  for (let t = +start; t <= +src.to; t += 24 * HOUR) {
    const d = localDate(new Date(t));
    const c = byDay.get(d);
    const w = worked.get(d);
    const workHours = w !== undefined ? w : c ? 0 : null;
    consecutive = workHours && workHours > 0 ? consecutive + 1 : workHours === 0 ? 0 : consecutive;
    const sleepHours =
      c?.sleepStart && c.sleepEnd ? Math.max(0, (+new Date(c.sleepEnd) - +new Date(c.sleepStart)) / HOUR) : null;
    out.push({
      date: d,
      workHours,
      sleepHours,
      mood: c?.mood ?? null,
      triggerCount: c?.triggers.length ?? 0,
      consecutiveWorkDays: consecutive,
    });
  }
  return out;
}

/** Indikator Pikiran hari ini + Prediksi Pikiran besok dari riwayat. */
export function pikiranSummary(records: readonly DailyRecord[]): {
  indicator: PikiranIndicator;
  prediction: PikiranPrediction;
} {
  const prediction = predictPikiranTomorrow(records);
  const today = records[records.length - 1];
  const indicator = pikiranIndicator(today?.mood ?? null, today?.triggerCount ?? 0, prediction.level === "tinggi");
  return { indicator, prediction };
}

const INDICATOR_TO_LEVEL: Record<PikiranIndicator, PikiranLevel> = { hijau: "ringan", kuning: "sedang", merah: "berat" };

export interface PlanInputSources {
  /** Tanggal yang direncanakan (hari ini atau besok). */
  date: Date;
  settings: DriverSettings;
  /** Riwayat Cek Waras (beberapa hari terakhir, termasuk hari ini bila ada). */
  checkins: readonly Checkin[];
  shifts: readonly Shift[];
  breaks: readonly Break[];
  /** Bila tidak diisi: dihitung dari riwayat (Indikator Pikiran hari terakhir). */
  pikiran?: PikiranLevel;
  /** Bila tidak diisi: dihitung dari riwayat (Prediksi Pikiran). */
  prediksiPikiranTinggi?: boolean;
}

/**
 * Satu pintu dari data tersimpan → masukan `usePlan` / `buildPlan`.
 * Bila merencanakan HARI INI dan Cek Waras hari ini ada, KSS-nya dipakai sebagai kalibrasi pagi.
 * Pikiran & Prediksi Pikiran dihitung otomatis dari 28 hari terakhir bila tidak diisi.
 */
export function toPlanInput(src: PlanInputSources): PlanInput {
  const sleeps = sleepsFromCheckins(src.checkins);
  const day = localDate(src.date);
  const todayCheckin = src.checkins.find((c) => localDate(c.at) === day);
  const chronotype = src.settings.chronotype ?? "menengah";
  let { pikiran, prediksiPikiranTinggi } = src;
  if (pikiran === undefined || prediksiPikiranTinggi === undefined) {
    const isToday = !!todayCheckin;
    const to = isToday ? src.date : new Date(+src.date - 24 * HOUR); // riwayat sampai hari sebelum hari yang direncanakan
    const records = dailyRecordsFrom({ checkins: src.checkins, shifts: src.shifts, breaks: src.breaks, from: new Date(+to - 27 * 24 * HOUR), to });
    const sum = pikiranSummary(records);
    pikiran ??= INDICATOR_TO_LEVEL[sum.indicator];
    prediksiPikiranTinggi ??= sum.prediction.level === "tinggi";
  }
  const alertness = todayCheckin
    ? { chronotype, ...calibrationFromCheckin(sleeps, new Date(todayCheckin.at), todayCheckin.kss, { chronotype }) }
    : { chronotype };
  return {
    date: new Date(src.date.getFullYear(), src.date.getMonth(), src.date.getDate()),
    startHour: src.settings.usualStartHour,
    dailyLimitHours: src.settings.dailyLimitHours,
    usualWorkHours: usualWorkHours(src.shifts, src.breaks, src.date),
    sleeps,
    usualSleepHours: usualSleepHours(src.checkins, src.date),
    alertness,
    quietHours: src.settings.quietHours,
    pikiran,
    prediksiPikiranTinggi,
    consecutiveWorkDays: consecutiveWorkDays(src.shifts, src.date),
  };
}

/** Jadwal → baris tabel `plans` (waktu ISO). */
export function planToRow(
  plan: Plan,
  meta: { id: Uuid; userId: Uuid; source: "auto" | "edited"; pikiran: PikiranLevel | null; prediksiPikiranTinggi: boolean; now?: Date },
): PlanRow {
  return {
    id: meta.id,
    userId: meta.userId,
    date: localDate(plan.date),
    blocks: plan.blocks.map((b) => ({ ...b, start: b.start.toISOString(), end: b.end.toISOString() })),
    reasons: plan.reasons,
    capHours: plan.capHours,
    source: meta.source,
    pikiran: meta.pikiran,
    prediksiPikiranTinggi: meta.prediksiPikiranTinggi,
    createdAt: (meta.now ?? new Date()).toISOString(),
  };
}
