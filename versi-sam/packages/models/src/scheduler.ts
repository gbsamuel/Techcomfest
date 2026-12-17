import { formatSlotTime, type AlertnessSlot, type DangerZoneWindow } from './alertness.js';
import type { StressRiskLevel } from './types.js';

export type PlanBlockKind = 'work' | 'rest' | 'sleep' | 'off';

export interface PlanBlock {
  start: string; // "HH.MM"
  end: string; // "HH.MM"
  startSlot: number; // 0..47
  endSlot: number; // 1..48
  kind: PlanBlockKind;
  reason?: string;
}

export interface DailyPlan {
  date: string;
  blocks: PlanBlock[];
  dangerZones: DangerZoneWindow[];
  totalWorkMinutes: number;
  lightenedForStress: boolean;
}

export interface WeeklyPlan {
  startDate: string;
  days: DailyPlan[];
}

export interface SchedulerConstraints {
  maxDailyHours: number; // bawaan 8 jam
  usualStartHour: number; // mis. 6.0 (06.00)
  minSleepHours: number; // >= 7 jam
  maxContinuousWorkMinutes: number; // <= 240 menit (4 jam)
  minBreakMinutes: number; // >= 30 menit
}

export interface GeneratePlanInput {
  date: string;
  constraints?: Partial<SchedulerConstraints>;
  alertnessSlots: AlertnessSlot[];
  dangerZones: DangerZoneWindow[];
  personalBusyHours: number[]; // jam 0..23 yang ramai pribadi
  stressRisk?: StressRiskLevel;
  mood?: number | null;
  forceDayOff?: boolean;
}

export const DEFAULT_CONSTRAINTS: SchedulerConstraints = {
  maxDailyHours: 8,
  usualStartHour: 6,
  minSleepHours: 7,
  maxContinuousWorkMinutes: 240,
  minBreakMinutes: 30,
};

function mergeSlotsToBlocks(
  slotKinds: PlanBlockKind[],
  dangerZones: DangerZoneWindow[],
  busyHourSet: Set<number>
): PlanBlock[] {
  const blocks: PlanBlock[] = [];
  let start = 0;
  let current = slotKinds[0];

  const buildReason = (kind: PlanBlockKind, s: number, e: number): string => {
    const startHour = Math.floor(s / 2);
    const overlapsDanger = dangerZones.some((dz) => s < dz.endSlot && e > dz.startSlot);
    if (kind === 'rest') {
      if (overlapsDanger) {
        return 'Jam rawan ngantukmu dan cocok untuk berhenti sejenak.';
      }
      return 'Jeda wajib minimal 30 menit agar fokus tetap terjaga.';
    }
    if (kind === 'work') {
      if (busyHourSet.has(startHour)) {
        return 'Jam ramai pribadimu; kondisi badan masih aman untuk narik.';
      }
      return 'Slot kerja seimbang sesuai batas harian.';
    }
    if (kind === 'sleep') {
      return 'Istirahat malam minimal 7 jam sebelum berangkat besok.';
    }
    return 'Hari libur pemulihan.';
  };

  for (let i = 1; i <= 48; i++) {
    if (i === 48 || slotKinds[i] !== current) {
      if (current === 'work' || current === 'rest' || current === 'sleep' || current === 'off') {
        blocks.push({
          startSlot: start,
          endSlot: i,
          start: formatSlotTime(start),
          end: formatSlotTime(i),
          kind: current,
          reason: buildReason(current, start, i),
        });
      }
      if (i < 48) {
        start = i;
        current = slotKinds[i];
      }
    }
  }

  return blocks;
}

/**
 * Menyusun jadwal harian (slot 30 menit) dengan algoritma greedy yang memenuhi seluruh batas keras:
 * - total narik <= batas harian (TIDAK PERNAH menambah jam di atas batas)
 * - istirahat >= 30 menit tiap <= 4 jam narik
 * - tidur >= 7 jam sebelum mulai besok
 * - tidak ada blok narik di zona rawan kantuk
 * - lebih ringan saat risiko stres tinggi / suasana hati 4-5
 */
export function generateTomorrowPlan(input: GeneratePlanInput): DailyPlan {
  const c: SchedulerConstraints = {
    ...DEFAULT_CONSTRAINTS,
    ...input.constraints,
  };

  const lightenedForStress =
    input.stressRisk === 'high' || (input.mood !== undefined && input.mood !== null && input.mood >= 4);

  if (input.forceDayOff) {
    const offSlots: PlanBlockKind[] = Array(48).fill('off');
    // Tetap tandai tidur malam
    const startSlot = Math.max(10, Math.min(20, Math.round(c.usualStartHour * 2)));
    const sleepSlotsNeeded = Math.ceil(c.minSleepHours * 2); // 14 slot = 7 jam
    for (let k = 1; k <= sleepSlotsNeeded; k++) {
      const idx = (startSlot - k + 48) % 48;
      offSlots[idx] = 'sleep';
    }
    return {
      date: input.date,
      blocks: mergeSlotsToBlocks(offSlots, input.dangerZones, new Set()),
      dangerZones: input.dangerZones,
      totalWorkMinutes: 0,
      lightenedForStress,
    };
  }

  // TIDAK PERNAH melebihi c.maxDailyHours; saat stres tinggi, ringankan jadi maksimal 6 jam
  const effectiveMaxHours = lightenedForStress
    ? Math.min(c.maxDailyHours, 6)
    : c.maxDailyHours;
  const maxWorkSlots = Math.floor((effectiveMaxHours * 60) / 30);

  const slots: PlanBlockKind[] = Array(48).fill('rest');
  const startSlot = Math.max(8, Math.min(24, Math.round(c.usualStartHour * 2)));
  const sleepSlotsNeeded = Math.ceil(c.minSleepHours * 2); // >= 14 slot = 7 jam

  // 1. Kunci slot tidur >= 7 jam sebelum jam mulai besok
  const sleepSet = new Set<number>();
  for (let k = 1; k <= sleepSlotsNeeded; k++) {
    const idx = (startSlot - k + 48) % 48;
    slots[idx] = 'sleep';
    sleepSet.add(idx);
  }

  // 2. Tandai slot zona rawan agar TIDAK PERNAH dipakai untuk narik
  const dangerSlotSet = new Set<number>();
  for (const dz of input.dangerZones) {
    for (let s = dz.startSlot; s < dz.endSlot; s++) {
      dangerSlotSet.add(s);
    }
  }
  for (const al of input.alertnessSlots) {
    if (al.isDangerZone) {
      dangerSlotSet.add(al.slotIndex);
    }
  }

  // 3. Beri skor tiap slot kandidat kerja (mulai dari startSlot sampai sebelum tidur malam)
  const busyHourSet = new Set(input.personalBusyHours);
  const candidateScores: Array<{ slot: number; score: number }> = [];

  for (let s = startSlot; s < 48; s++) {
    if (sleepSet.has(s) || dangerSlotSet.has(s)) continue;
    const hour = Math.floor(s / 2);
    // Hindari narik terlalu larut malam jika tidak biasa
    if (hour >= 22) continue;

    let score = 1;
    if (busyHourSet.has(hour)) score += 3;
    // Prioritas jam wajar siang/pagi/sore sesuai kebiasaan berangkat
    if (hour >= c.usualStartHour && hour <= c.usualStartHour + 12) score += 1;
    candidateScores.push({ slot: s, score });
  }

  // Urutkan skor tertinggi, lalu urut jam lebih awal agar jadwal kompak
  candidateScores.sort((a, b) => b.score - a.score || a.slot - b.slot);

  const selectedWorkSlots = new Set<number>();
  const maxContinuousSlots = Math.floor(c.maxContinuousWorkMinutes / 30); // 8 slot = 4 jam

  // Helper: cek apakah menambah slot s melanggar aturan istirahat >= 30 menit per <= 4 jam narik
  const wouldViolateBreakRule = (candidateSlot: number): boolean => {
    let run = 1;
    for (let prev = candidateSlot - 1; prev >= 0 && selectedWorkSlots.has(prev); prev--) {
      run += 1;
    }
    for (let next = candidateSlot + 1; next < 48 && selectedWorkSlots.has(next); next++) {
      run += 1;
    }
    return run > maxContinuousSlots;
  };

  for (const cand of candidateScores) {
    if (selectedWorkSlots.size >= maxWorkSlots) break;
    if (wouldViolateBreakRule(cand.slot)) continue;
    selectedWorkSlots.add(cand.slot);
    slots[cand.slot] = 'work';
  }

  const blocks = mergeSlotsToBlocks(slots, input.dangerZones, busyHourSet);
  const totalWorkMinutes = selectedWorkSlots.size * 30;

  return {
    date: input.date,
    blocks,
    dangerZones: input.dangerZones,
    totalWorkMinutes,
    lightenedForStress,
  };
}

/**
 * Menyusun jadwal 7 hari ke depan dengan minimal 1 hari libur per minggu.
 */
export function generateWeeklyPlan(params: {
  startDate: string; // YYYY-MM-DD
  constraints?: Partial<SchedulerConstraints>;
  alertnessSlots: AlertnessSlot[];
  dangerZones: DangerZoneWindow[];
  personalBusyHours: number[];
  stressRisk?: StressRiskLevel;
  mood?: number | null;
  preferredDayOffIndex?: number; // 0..6, bawaan hari ke-6 (Minggu/ke-7)
}): WeeklyPlan {
  const baseDate = new Date(`${params.startDate}T00:00:00.000Z`);
  const offIndex = params.preferredDayOffIndex ?? 6;
  const days: DailyPlan[] = [];

  for (let d = 0; d < 7; d++) {
    const dt = new Date(baseDate.getTime() + d * 86_400_000);
    const isoDate = dt.toISOString().slice(0, 10);
    days.push(
      generateTomorrowPlan({
        date: isoDate,
        constraints: params.constraints,
        alertnessSlots: params.alertnessSlots,
        dangerZones: params.dangerZones,
        personalBusyHours: params.personalBusyHours,
        stressRisk: params.stressRisk,
        mood: params.mood,
        forceDayOff: d === offIndex,
      })
    );
  }

  return {
    startDate: params.startDate,
    days,
  };
}

export interface PlanValidationResult {
  valid: boolean;
  violations: string[];
}

/**
 * Memvalidasi rencana harian atau mingguan terhadap seluruh batas keras keselamatan.
 * Dipakai juga saat pengemudi menggeser blok jadwal di UI.
 */
export function validatePlan(
  plan: DailyPlan | WeeklyPlan,
  constraints: Partial<SchedulerConstraints> = {}
): PlanValidationResult {
  const c: SchedulerConstraints = { ...DEFAULT_CONSTRAINTS, ...constraints };
  const violations: string[] = [];

  const days = 'days' in plan ? plan.days : [plan];

  for (const day of days) {
    let workMinutes = 0;
    let sleepMinutes = 0;
    let continuousWork = 0;

    // Ekspansi per slot 30 menit untuk pemeriksaan presisi
    const slotKinds: PlanBlockKind[] = Array(48).fill('rest');
    for (const block of day.blocks) {
      for (let s = block.startSlot; s < block.endSlot && s < 48; s++) {
        slotKinds[s] = block.kind;
      }
    }

    const dangerSlotSet = new Set<number>();
    for (const dz of day.dangerZones) {
      for (let s = dz.startSlot; s < dz.endSlot; s++) {
        dangerSlotSet.add(s);
      }
    }

    let hitDanger = false;
    let maxContinuous = 0;

    for (let s = 0; s < 48; s++) {
      const k = slotKinds[s];
      if (k === 'work') {
        workMinutes += 30;
        continuousWork += 30;
        maxContinuous = Math.max(maxContinuous, continuousWork);
        if (dangerSlotSet.has(s)) {
          hitDanger = true;
        }
      } else {
        if (k === 'sleep') {
          sleepMinutes += 30;
        }
        continuousWork = 0;
      }
    }

    if (workMinutes > c.maxDailyHours * 60) {
      violations.push(
        `${day.date}: total narik ${(workMinutes / 60).toFixed(1)} jam melebihi batas harian ${c.maxDailyHours} jam.`
      );
    }

    if (maxContinuous > c.maxContinuousWorkMinutes) {
      violations.push(
        `${day.date}: ada blok narik ${(maxContinuous / 60).toFixed(1)} jam tanpa jeda >= ${c.minBreakMinutes} menit.`
      );
    }

    if (sleepMinutes < c.minSleepHours * 60) {
      violations.push(
        `${day.date}: jadwal tidur ${(sleepMinutes / 60).toFixed(1)} jam kurang dari minimal ${c.minSleepHours} jam.`
      );
    }

    if (hitDanger) {
      violations.push(
        `${day.date}: terdapat blok narik di dalam zona rawan kantuk.`
      );
    }
  }

  if ('days' in plan && plan.days.length >= 7) {
    const hasDayOff = plan.days.some((d) =>
      d.blocks.every((b) => b.kind === 'off' || b.kind === 'sleep' || b.kind === 'rest') &&
      !d.blocks.some((b) => b.kind === 'work')
    );
    if (!hasDayOff) {
      violations.push('Jadwal mingguan harus memiliki minimal 1 hari libur.');
    }
  }

  return {
    valid: violations.length === 0,
    violations,
  };
}
