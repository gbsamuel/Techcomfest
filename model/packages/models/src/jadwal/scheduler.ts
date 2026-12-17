/**
 * Penyusun Jadwal Waras — logika murni (bukan AI; algoritma dengan batas keras).
 * NARIK-WARAS-FINAL.md bag. 7.3.
 *
 * Batas KERAS (tidak pernah dilanggar):
 *  K1 total narik ≤ batas harian pengemudi DAN ≤ jam kerja biasanya ("tidak pernah menambah jam");
 *     lebih ringan saat Pikiran berat / Prediksi Pikiran tinggi.
 *  K2 narik maksimal 4 jam lalu istirahat ≥30 menit — UU 22/2009 LLAJ Pasal 90 ayat (3),
 *     dipakai sebagai ACUAN PEMBANDING (ojol berstatus mitra, bukan kewajiban hukum).
 *  K3 tidak narik di zona ngantuk berat (perkiraan KSS ≥ 7, model kewaspadaan).
 *  K4 selesai cukup awal untuk tidur ≥7 jam sebelum mulai besok (konsensus AASM/SRS 2015).
 * Preferensi LUNAK: istirahat ditaruh di jam paling rawan ngantuk dalam rentang yang boleh,
 * lalu — bila bisa — di jam yang ditandai sepi oleh pengemudi.
 * Setiap konstanta bertanda sumber, atau [produk] = keputusan produk yang dinyatakan (bukan klaim ilmiah).
 * Keselamatan dijaga batas keras bersumber: 4 jam → istirahat ≥ 30 menit, batas harian, tidur ≥ 7 jam, KSS ≥ 7.
 */
import { SEVERE_KSS, simulateAlertness, type AlertnessOptions, type AlertnessPoint, type SleepEpisode } from "./alertness";
import { isQuietAt } from "./jam-sepi";
import { clockDayStart, clockHour } from "../umum/clock";

export type PikiranLevel = "ringan" | "sedang" | "berat";

export interface PlanInput {
  /** Tanggal yang direncanakan (jam diabaikan; waktu lokal). */
  date: Date;
  /** Jam mulai narik biasanya (jam desimal, mis. 6 = 06.00). */
  startHour: number;
  /** Jam mulai narik hari berikutnya (untuk aturan tidur ≥7 jam). Bawaan = startHour. */
  nextStartHour?: number;
  /** Batas jam narik per hari yang diatur pengemudi; null = dimatikan. Bawaan 8 (acuan UU LLAJ Ps. 90). */
  dailyLimitHours?: number | null;
  /** Rata-rata jam narik pengemudi belakangan ini (bila ada). Jadwal tidak pernah melebihinya. */
  usualWorkHours?: number | null;
  /** Riwayat + rencana tidur (minimal malam sebelum hari ini) untuk model kewaspadaan. */
  sleeps: readonly SleepEpisode[];
  /** Lama tidur biasa pengemudi (median catatannya); dipakai bila tidur malam sebelumnya belum tercatat. */
  usualSleepHours?: number | null;
  /** Opsi model kewaspadaan (kronotipe, kalibrasi KSS pagi). */
  alertness?: Partial<AlertnessOptions>;
  /** Jam yang ditandai sepi (0–23). */
  quietHours?: readonly number[];
  /** Indikator Pikiran hari ini/besok. */
  pikiran?: PikiranLevel;
  /** Prediksi Pikiran besok tinggi. */
  prediksiPikiranTinggi?: boolean;
  /** Hari berturut-turut narik tanpa libur sampai kemarin. */
  consecutiveWorkDays?: number;
}

export type BlockKind = "narik" | "istirahat" | "tidur";

export type ReasonCode =
  | "BATAS_HARIAN"
  | "TIDAK_MENAMBAH_JAM"
  | "LEBIH_RINGAN_PIKIRAN"
  | "ISTIRAHAT_ATURAN_4_JAM"
  | "ISTIRAHAT_JAM_RAWAN"
  | "ISTIRAHAT_JAM_SEPI"
  | "HINDARI_ZONA_NGANTUK"
  | "MULAI_LEBIH_SIANG"
  | "TIDUR_7_JAM"
  | "SARAN_LIBUR"
  | "TIDAK_ADA_JAM_AMAN";

export interface PlanBlock {
  kind: BlockKind;
  start: Date;
  end: Date;
  reasons: ReasonCode[];
}

export interface Plan {
  date: Date;
  blocks: PlanBlock[];
  /** Total jam narik. */
  workHours: number;
  /** Batas jam yang dipakai (sudah termasuk keringanan). */
  capHours: number;
  /** Alasan tingkat hari. */
  reasons: ReasonCode[];
  /** Zona ngantuk berat (KSS ≥ 7) pada hari itu, untuk arsiran di peta aktivitas. */
  drowsyWindows: Array<{ start: Date; end: Date }>;
  /** Jam tidur yang disarankan & jam paling lambat (≥7 jam sebelum mulai besok). */
  bedtime: Date;
  latestBedtime: Date;
  /** Jam mulai hari berikutnya (dipakai validatePlan). */
  nextStart: Date;
  suggestDayOff: boolean;
}

/** Konstanta jadwal. Bertanda sumber atau [produk]. */
export const SCHEDULE_RULES = Object.freeze({
  /** UU LLAJ Ps. 90 ayat (3): istirahat setelah 4 jam berturut-turut (acuan pembanding). */
  maxStretchHours: 4,
  /** UU LLAJ Ps. 90 ayat (3): istirahat minimal 30 menit. */
  minBreakMinutes: 30,
  /** UU LLAJ Ps. 90 ayat (1): 8 jam/hari (acuan pembanding, bisa diubah pengemudi). */
  defaultDailyLimitHours: 8,
  /** AASM/SRS 2015: dewasa tidur ≥7 jam. */
  minSleepHours: 7,
  /** Tidur yang disarankan bila waktunya cukup: titik tengah rekomendasi dewasa 7–9 jam [hirshkowitz2015] (memilih titik tengah = [produk]). */
  preferredSleepHours: 8,
  /** Waktu pulang + bersiap tidur sebelum jam tidur. [produk] */
  windDownMinutes: 30,
  /** Keringanan saat Pikiran berat / prediksi tinggi: kurangi jam narik. [produk] (tidak ada studi "dosis" keringanan) */
  lighterReduceHours: 1,
  /** Keringanan: istirahat lebih panjang … [produk] */
  lighterBreakMinutes: 60,
  /** … dan rentang narik lebih pendek. [produk] */
  lighterMaxStretchHours: 3,
  /** Saran libur bila sudah narik berturut-turut sebanyak ini (doc: usulan ≥1 hari libur/minggu). */
  dayOffAfterDays: 6,
  /** Rentang minimal sebelum istirahat boleh ditaruh (agar tidak istirahat terlalu dini). [produk] */
  minStretchBeforeBreakHours: 2,
  /** Resolusi jadwal. */
  slotMinutes: 30,
  /** Istirahat boleh digeser maksimal sejauh ini dari posisi rata. [produk] */
  breakFlexMinutes: 60,
  /** Bobot selisih KSS saat memilih posisi istirahat. [produk] */
  drowsyWeight: 4,
  /** Bonus bila seluruh istirahat jatuh di jam yang ditandai sepi. [produk] */
  quietBonus: 1,
  /** Penalti per slot menjauh dari posisi rata (supaya tidak geser tanpa alasan). [produk] */
  distancePenalty: 0.05,
  /**
   * Istirahat hanya digeser ke jam lebih rawan (dan disebut "jam rawan") bila perkiraan KSS-nya
   * lebih tinggi ≥ ini dari posisi rata. Selisih lebih kecil dianggap tidak bermakna. [produk]
   */
  minKssGain: 0.3,
});

const MIN = 60_000;

const atHour = (date: Date, hour: number, offset?: number) =>
  new Date(+clockDayStart(date, offset) + Math.round(hour * 60) * MIN);

interface Slot {
  start: Date;
  kss: number;
  drowsy: boolean;
  quiet: boolean;
}

export function buildPlan(input: PlanInput): Plan {
  const R = SCHEDULE_RULES;
  const slotMs = R.slotMinutes * MIN;
  const lighter = input.pikiran === "berat" || input.prediksiPikiranTinggi === true;
  const reasons: ReasonCode[] = [];

  // K1: batas jam
  const limit = input.dailyLimitHours === undefined ? R.defaultDailyLimitHours : input.dailyLimitHours;
  let cap = Math.min(limit ?? Infinity, input.usualWorkHours ?? Infinity);
  if (!Number.isFinite(cap)) cap = R.defaultDailyLimitHours; // batas dimatikan & kebiasaan belum ada → acuan 8 jam [uuLlaj90]
  if (limit != null && cap === limit) reasons.push("BATAS_HARIAN");
  if (input.usualWorkHours != null && cap === input.usualWorkHours && (limit == null || input.usualWorkHours < limit)) {
    reasons.push("TIDAK_MENAMBAH_JAM");
  }
  if (lighter) {
    cap = Math.max(0, cap - R.lighterReduceHours);
    reasons.push("LEBIH_RINGAN_PIKIRAN");
  }
  const maxStretchSlots = Math.round(((lighter ? R.lighterMaxStretchHours : R.maxStretchHours) * 60) / R.slotMinutes);
  const breakSlots = Math.round((lighter ? R.lighterBreakMinutes : R.minBreakMinutes) / R.slotMinutes);
  const minStretchSlots = Math.round((R.minStretchBeforeBreakHours * 60) / R.slotMinutes);

  // K4: batas waktu selesai
  const offset = input.alertness?.timeZoneOffsetMinutes;
  const nextStart = atHour(new Date(+input.date + 24 * 60 * MIN), input.nextStartHour ?? input.startHour, offset);
  const latestBedtime = new Date(+nextStart - R.minSleepHours * 60 * MIN);
  const latestEnd = new Date(+latestBedtime - R.windDownMinutes * MIN);
  const dayStart = atHour(input.date, input.startHour, offset);

  // Tidur malam SEBELUM hari itu: kalau belum tercatat (merencanakan besok), pakai lama tidur BIASA pengemudi
  // (median catatannya, dari mapper) yang berakhir sebelum jam mulai. Bila belum ada catatan: 7 jam = batas
  // bawah rekomendasi [watson2015] — perkiraan tidur yang lebih pendek = jadwal lebih hati-hati.
  // Tanpa ini model mengira pengemudi melek semalaman dan menggeser jadwal secara keliru.
  const priorNightRecorded = input.sleeps.some(
    (e) => +e.end > +dayStart - 12 * 60 * MIN && +e.end <= +dayStart + 6 * 60 * MIN,
  );
  const assumedPrior = priorNightRecorded
    ? []
    : [
        {
          start: new Date(+dayStart - (R.windDownMinutes + (input.usualSleepHours ?? R.minSleepHours) * 60) * MIN),
          end: new Date(+dayStart - R.windDownMinutes * MIN),
        },
      ];

  // Model kewaspadaan untuk hari itu (dengan tidur malam berikutnya diasumsikan sesuai jadwal).
  const points = simulateAlertness(
    [...input.sleeps, ...assumedPrior, { start: latestBedtime, end: nextStart }],
    atHour(input.date, 0, offset),
    nextStart,
    { ...input.alertness, stepMin: R.slotMinutes },
  );
  const kssAt = (t: Date) => {
    let best: AlertnessPoint | undefined;
    for (const p of points) if (!best || Math.abs(+p.t - +t) < Math.abs(+best.t - +t)) best = p;
    return best?.kss ?? 1;
  };

  const slots: Slot[] = [];
  for (let t = +dayStart; t + slotMs <= +latestEnd; t += slotMs) {
    const start = new Date(t);
    const mid = new Date(t + slotMs / 2);
    const kss = kssAt(mid);
    const hour = clockHour(mid, offset);
    slots.push({ start, kss, drowsy: kss >= SEVERE_KSS, quiet: isQuietAt(input.quietHours ?? [], hour) });
  }

  const blocks: PlanBlock[] = [];
  const targetSlots = Math.floor((cap * 60) / R.slotMinutes);
  let worked = 0;
  let i = 0;

  // Mulai lebih siang bila awal hari masih zona ngantuk berat (K3).
  while (i < slots.length && slots[i]!.drowsy) i++;
  if (i > 0 && i < slots.length) reasons.push("MULAI_LEBIH_SIANG");

  let skippedDrowsy = false;
  const flexSlots = Math.round((R.breakFlexMinutes) / R.slotMinutes);
  while (worked < targetSlots && i < slots.length) {
    if (slots[i]!.drowsy) {
      skippedDrowsy = true; // zona ngantuk berat → tidak narik (K3)
      i++;
      continue;
    }
    const remaining = targetSlots - worked;
    // Jumlah istirahat minimal yang dibutuhkan aturan 4 jam untuk sisa jam narik.
    const breaksLeft = Math.max(0, Math.ceil(remaining / maxStretchSlots) - 1);
    // Rentang terpanjang yang mungkin dari i (berhenti di zona ngantuk / batas rentang / sisa jam).
    let e = i;
    while (e < slots.length && !slots[e]!.drowsy && e - i < maxStretchSlots && e - i < remaining) e++;
    let end = e;
    const breakReasons: ReasonCode[] = ["ISTIRAHAT_ATURAN_4_JAM"];
    if (remaining - (e - i) > 0) {
      // Rentang ideal = sisa jam dibagi rata; istirahat boleh digeser ±flex ke jam lebih rawan / sepi,
      // asal sisa jam masih muat dalam (istirahat tersisa × 4 jam).
      const ideal = Math.round(remaining / (breaksLeft + 1));
      const minLen = Math.max(1, remaining - breaksLeft * maxStretchSlots, ideal - flexSlots, Math.min(minStretchSlots, e - i));
      const maxLen = Math.min(e - i, ideal + flexSlots);
      const windowKss = (k: number) => {
        const w = slots.slice(k, k + breakSlots);
        return w.length ? w.reduce((a, x) => a + x.kss, 0) / w.length : -Infinity;
      };
      const isQuiet = (k: number) => {
        const w = slots.slice(k, k + breakSlots);
        return w.length > 0 && w.every((x) => x.quiet);
      };
      const idealK = i + Math.min(Math.max(ideal, minLen), maxLen);
      let bestK = idealK;
      let bestScore = -Infinity;
      for (let len = minLen; len <= maxLen; len++) {
        const k = i + len;
        // Skor: kantuk relatif terhadap posisi ideal + bonus jam sepi − sedikit penalti jauh dari ideal. [produk]
        const gain = windowKss(k) - windowKss(idealK);
        const score =
          (gain >= R.minKssGain ? gain * R.drowsyWeight : 0) +
          (isQuiet(k) ? R.quietBonus : 0) -
          Math.abs(k - idealK) * R.distancePenalty;
        if (score > bestScore + 1e-9) {
          bestScore = score;
          bestK = k;
        }
      }
      end = bestK;
      if (windowKss(end) - windowKss(idealK) >= R.minKssGain) breakReasons.push("ISTIRAHAT_JAM_RAWAN");
      if (isQuiet(end)) breakReasons.push("ISTIRAHAT_JAM_SEPI");
    }
    blocks.push({ kind: "narik", start: slots[i]!.start, end: new Date(+slots[i]!.start + (end - i) * slotMs), reasons: [] });
    worked += end - i;
    i = end;
    if (worked >= targetSlots || i >= slots.length) break;

    // Istirahat ≥ breakSlots; diperpanjang selama slot berikutnya zona ngantuk berat (K3).
    let b = i + breakSlots;
    while (b < slots.length && slots[b]!.drowsy) {
      b++;
      skippedDrowsy = true;
    }
    const breakEnd = b < slots.length ? slots[b]!.start : new Date(+slots[slots.length - 1]!.start + slotMs);
    if (b > i + breakSlots) breakReasons.push("HINDARI_ZONA_NGANTUK");
    blocks.push({ kind: "istirahat", start: slots[i]!.start, end: breakEnd, reasons: breakReasons });
    i = b;
  }
  if (skippedDrowsy) reasons.push("HINDARI_ZONA_NGANTUK");

  // Buang istirahat di ujung (tidak ada narik setelahnya).
  while (blocks.length && blocks[blocks.length - 1]!.kind === "istirahat") blocks.pop();
  if (!blocks.some((b) => b.kind === "narik") && targetSlots > 0) reasons.push("TIDAK_ADA_JAM_AMAN");

  // Tidur: ideal 8 jam bila sempat, minimal 7 jam (K4).
  const lastEnd = blocks.length ? blocks[blocks.length - 1]!.end : dayStart;
  const preferredBed = new Date(+nextStart - R.preferredSleepHours * 60 * MIN);
  const earliestBed = new Date(+lastEnd + R.windDownMinutes * MIN);
  const bedtime = preferredBed >= earliestBed ? preferredBed : latestBedtime;
  blocks.push({ kind: "tidur", start: bedtime, end: nextStart, reasons: ["TIDUR_7_JAM"] });
  reasons.push("TIDUR_7_JAM");

  const suggestDayOff = (input.consecutiveWorkDays ?? 0) >= R.dayOffAfterDays;
  if (suggestDayOff) reasons.push("SARAN_LIBUR");

  const drowsy: Array<{ start: Date; end: Date }> = [];
  let ds: Date | null = null;
  for (const p of points) {
    const hit = !p.asleep && p.kss >= SEVERE_KSS;
    if (hit && !ds) ds = p.t;
    if (!hit && ds) {
      drowsy.push({ start: ds, end: p.t });
      ds = null;
    }
  }

  return {
    date: atHour(input.date, 0, offset),
    blocks,
    workHours: (worked * R.slotMinutes) / 60,
    capHours: cap,
    reasons: [...new Set(reasons)],
    drowsyWindows: drowsy,
    bedtime,
    latestBedtime,
    nextStart,
    suggestDayOff,
  };
}

// ---------------------------------------------------------------------------
// Validasi (untuk jadwal yang digeser pengemudi di tab Minggu)
// ---------------------------------------------------------------------------

export interface PlanViolation {
  code: "MELEBIHI_BATAS" | "LEBIH_4_JAM_TANPA_ISTIRAHAT" | "NARIK_DI_ZONA_NGANTUK" | "TIDUR_KURANG_7_JAM";
  message: string;
}

export function validatePlan(
  blocks: readonly PlanBlock[],
  opts: { capHours: number; drowsyWindows: ReadonlyArray<{ start: Date; end: Date }>; nextStart: Date },
): PlanViolation[] {
  const R = SCHEDULE_RULES;
  const out: PlanViolation[] = [];
  const work = blocks.filter((b) => b.kind === "narik").sort((a, b) => +a.start - +b.start);
  const hours = work.reduce((a, b) => a + (+b.end - +b.start) / 3_600_000, 0);
  if (hours > opts.capHours + 1e-9) out.push({ code: "MELEBIHI_BATAS", message: `Total narik ${hours} jam melebihi batas ${opts.capHours} jam.` });

  // Rentang berturut-turut: blok narik yang jedanya < 30 menit dihitung satu rentang.
  let stretchStart: Date | null = null;
  let prevEnd: Date | null = null;
  for (const b of work) {
    const gapMin = prevEnd ? (+b.start - +prevEnd) / MIN : Infinity;
    if (stretchStart === null || gapMin >= R.minBreakMinutes) stretchStart = b.start;
    if ((+b.end - +stretchStart) / 3_600_000 > R.maxStretchHours + 1e-9) {
      out.push({ code: "LEBIH_4_JAM_TANPA_ISTIRAHAT", message: "Ada lebih dari 4 jam narik tanpa istirahat minimal 30 menit." });
      break;
    }
    prevEnd = b.end;
  }

  for (const b of work) {
    if (opts.drowsyWindows.some((w) => +b.start < +w.end && +b.end > +w.start)) {
      out.push({ code: "NARIK_DI_ZONA_NGANTUK", message: "Ada jam narik di zona rawan ngantuk berat." });
      break;
    }
  }

  const last = work[work.length - 1];
  if (last && (+opts.nextStart - +last.end) / 3_600_000 < R.minSleepHours + R.windDownMinutes / 60) {
    out.push({ code: "TIDUR_KURANG_7_JAM", message: "Selesai terlalu malam: waktu tidur sebelum mulai besok kurang dari 7 jam." });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Penjelasan (template berbasis kode alasan; penjelasan panjang lewat Kawan Waras)
// ---------------------------------------------------------------------------

const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}`;

export function explainPlan(plan: Plan): string[] {
  const lines: string[] = [];
  const work = plan.blocks.filter((b) => b.kind === "narik");
  const sleep = plan.blocks.find((b) => b.kind === "tidur");
  if (plan.reasons.includes("TIDAK_ADA_JAM_AMAN")) {
    lines.push("Kamu diperkirakan sangat ngantuk sepanjang waktu yang tersedia. Sebaiknya istirahat dulu hari ini, jangan narik.");
  }
  if (plan.suggestDayOff) lines.push("Kamu sudah narik berhari-hari tanpa libur. Pertimbangkan ambil libur besok.");
  if (work.length) {
    const ranges = work.map((b) => `${hhmm(b.start)}–${hhmm(b.end)}`).join(", ");
    const why = plan.reasons.includes("LEBIH_RINGAN_PIKIRAN")
      ? "dibuat lebih ringan karena pikiranmu lagi berat"
      : plan.reasons.includes("TIDAK_MENAMBAH_JAM")
        ? "tidak lebih dari jam narikmu biasanya"
        : "sesuai batas yang kamu atur";
    lines.push(`Narik ${ranges} (${plan.workHours} jam, ${why}).`);
  }
  for (const b of plan.blocks.filter((x) => x.kind === "istirahat")) {
    const parts: string[] = [];
    if (b.reasons.includes("ISTIRAHAT_JAM_RAWAN")) parts.push("jam rawan ngantukmu");
    if (b.reasons.includes("ISTIRAHAT_JAM_SEPI")) parts.push("biasanya sepi buatmu");
    if (b.reasons.includes("HINDARI_ZONA_NGANTUK")) parts.push("diperpanjang karena masuk zona ngantuk berat");
    if (!parts.length) {
      parts.push(
        plan.reasons.includes("LEBIH_RINGAN_PIKIRAN")
          ? `supaya tidak lebih dari ${SCHEDULE_RULES.lighterMaxStretchHours} jam narik tanpa jeda (jadwal ringan)`
          : `supaya tidak lebih dari ${SCHEDULE_RULES.maxStretchHours} jam narik tanpa jeda`,
      );
    }
    lines.push(`Istirahat ${hhmm(b.start)}–${hhmm(b.end)}: ${parts.join(", dan ")}.`);
  }
  if (plan.reasons.includes("MULAI_LEBIH_SIANG") && work[0]) {
    lines.push(`Mulai jam ${hhmm(work[0].start)}, lebih siang dari biasanya, karena pagi ini kamu diperkirakan masih sangat ngantuk.`);
  }
  if (work.length && sleep) {
    lines.push(
      `Pulang ${hhmm(work[work.length - 1]!.end)}. Tidur jam ${hhmm(sleep.start)} (paling lambat ${hhmm(plan.latestBedtime)}) supaya cukup tidur sebelum mulai lagi jam ${hhmm(sleep.end)}.`,
    );
  }
  return lines;
}
