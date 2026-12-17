import { buildPlan, clockDateKey, pikiranIndicator, validatePlan } from "@narik-waras/models";
import type { PikiranLevel, PikiranPrediction, Plan } from "@narik-waras/models";
import { dailyRecordsFrom, pikiranSummary, toPlanInput } from "@narik-waras/shared";
import type { Break, Checkin, DriverSettings, Shift } from "@narik-waras/shared";

export const WIB_OFFSET_MINUTES = 7 * 60;
const DAY = 86_400_000;
const MINUTE = 60_000;
const HISTORY_DAYS = 28;

export interface PlannerHistory {
  settings: DriverSettings | null;
  checkins: Checkin[];
  shifts: Shift[];
  breaks: Break[];
}

export function dateKey(at: Date) {
  return clockDateKey(at, WIB_OFFSET_MINUTES);
}

export function dayStart(date: string) {
  return new Date(`${date}T00:00:00+07:00`);
}

export function shiftDay(date: string, days: number) {
  return dateKey(new Date(+dayStart(date) + days * DAY));
}

const indicatorLevels = { hijau: "ringan", kuning: "sedang", merah: "berat" } as const;

export function calculatePlanner(history: PlannerHistory, date: string, now: Date) {
  const target = dayStart(date);
  const before = new Date(+target - 1);
  const historyStart = new Date(+target - HISTORY_DAYS * DAY);
  const existingCheckins = history.checkins.filter((checkin) => +new Date(checkin.at) <= +now);
  const records = dailyRecordsFrom({
    ...history,
    checkins: existingCheckins,
    shifts: history.shifts.filter((shift) => shift.endedAt && +new Date(shift.endedAt) <= Math.min(+before, +now)),
    from: historyStart,
    to: new Date(Math.min(+before, +now)),
    timeZoneOffsetMinutes: WIB_OFFSET_MINUTES,
  });
  const hasEvidence = records.some((record) => record.mood !== null || record.sleepHours !== null
    || (record.workHours ?? 0) > 0 || record.triggerCount > 0);
  const prediction: PikiranPrediction | null = hasEvidence ? pikiranSummary(records).prediction : null;
  const high = prediction?.level === "tinggi";
  const latestCheckInDay = date <= dateKey(now) ? date : dateKey(now);
  const checkins = existingCheckins.filter((checkin) => dateKey(new Date(checkin.at)) <= latestCheckInDay);
  const current = checkins.find((checkin) => dateKey(new Date(checkin.at)) === latestCheckInDay);
  const pikiran: PikiranLevel = indicatorLevels[pikiranIndicator(current?.mood ?? null, current?.triggers.length ?? 0, high)];
  const settings = history.settings;

  if (!settings) return { plan: null, prediction, pikiran, high, earliestStart: null };

  const input = toPlanInput({
    ...history, checkins, date: target, settings, pikiran, prediksiPikiranTinggi: high,
    timeZoneOffsetMinutes: WIB_OFFSET_MINUTES,
  });
  return {
    plan: buildPlan(input), prediction, pikiran, high,
    earliestStart: new Date(+target + Math.round(settings.usualStartHour * 60) * MINUTE),
  };
}

export function shiftPlan(plan: Plan, minutes: number, earliestStart: Date) {
  if (!Number.isInteger(minutes) || minutes < -120 || minutes > 120 || minutes % 15 !== 0) return null;
  const blocks = plan.blocks.map((block) => block.kind === "tidur" ? block : ({
    ...block,
    start: new Date(+block.start + minutes * MINUTE),
    end: new Date(+block.end + minutes * MINUTE),
    reasons: [],
  }));
  const first = blocks.find((block) => block.kind !== "tidur");
  if (!first || first.start < earliestStart
    || blocks.some((block, index) => block.end <= block.start || (index > 0 && blocks[index - 1]!.end > block.start))
    || validatePlan(blocks, plan).length) return null;
  return { ...plan, blocks };
}
