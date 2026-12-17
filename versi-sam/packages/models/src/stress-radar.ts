import type { StressRiskLevel } from './types.js';

/**
 * Bobot awal Radar Stres berbasis aturan sederhana.
 * TODO: dikalibrasi dengan PSS-4 mingguan setelah data uji terkumpul.
 */
export const STRESS_WEIGHT_OVER_LIMIT_HOURS = 1.6;
export const STRESS_WEIGHT_NO_DAY_OFF = 1.8;
export const STRESS_WEIGHT_QUIET_BLOCKS = 1.2;
export const STRESS_WEIGHT_SHORT_SLEEP = 1.6;
export const STRESS_WEIGHT_RT_VARIABILITY = 1.2;
export const STRESS_WEIGHT_HIGH_MOOD = 2.2;
export const STRESS_WEIGHT_TRIGGERS = 0.8;

export const STRESS_THRESHOLD_MEDIUM = 2.5;
export const STRESS_THRESHOLD_HIGH = 5.0;

export interface StressRadarInput {
  avgDailyWorkHours: number;
  dailyLimitHours: number;
  daysWithoutOff: number;
  quietBlockRatio: number; // 0..1 proporsi blok sepi
  avgSleepHours: number;
  pvtRtStdMs: number | null; // variasi waktu reaksi (ms)
  recentMoods: number[]; // 1..5
  recentTriggers: string[];
}

export interface StressRadarOutput {
  riskLevel: StressRiskLevel;
  score: number;
  reasons: string[];
  modelVersion: string;
}

/**
 * Antarmuka agar versi aturan dapat diganti model belajar setelah data cukup.
 */
export interface StressRiskPredictor {
  predict(input: StressRadarInput): StressRadarOutput;
}

export class RuleBasedStressRadar implements StressRiskPredictor {
  predict(input: StressRadarInput): StressRadarOutput {
    let score = 0;
    const reasons: string[] = [];

    if (input.avgDailyWorkHours > input.dailyLimitHours) {
      score += STRESS_WEIGHT_OVER_LIMIT_HOURS;
      reasons.push(
        `Rata-rata jam narik (${input.avgDailyWorkHours.toFixed(1)} jam) melebihi batas harianmu (${input.dailyLimitHours} jam).`
      );
    }

    if (input.daysWithoutOff >= 7) {
      score += STRESS_WEIGHT_NO_DAY_OFF;
      reasons.push(`${input.daysWithoutOff} hari berturut-turut belum mengambil hari libur.`);
    }

    if (input.quietBlockRatio >= 0.45) {
      score += STRESS_WEIGHT_QUIET_BLOCKS;
      reasons.push('Banyak blok narik terasa sepi sehingga melelahkan mental.');
    }

    if (input.avgSleepHours < 6) {
      score += STRESS_WEIGHT_SHORT_SLEEP;
      reasons.push(`Rata-rata tidur ${input.avgSleepHours.toFixed(1)} jam (< 6 jam).`);
    }

    if (input.pvtRtStdMs !== null && input.pvtRtStdMs >= 95) {
      score += STRESS_WEIGHT_RT_VARIABILITY;
      reasons.push('Variasi waktu reaksimu meningkat dibanding kondisi stabil.');
    }

    const highMoodCount = input.recentMoods.filter((m) => m >= 4).length;
    if (highMoodCount >= 2 || input.recentMoods.at(-1) === 5) {
      score += STRESS_WEIGHT_HIGH_MOOD;
      reasons.push('Suasana hati tercatat agak/sangat tertekan dalam beberapa hari terakhir.');
    }

    if (input.recentTriggers.length >= 2) {
      score += STRESS_WEIGHT_TRIGGERS;
      reasons.push(`Ada ${input.recentTriggers.length} pemicu stres yang berulang.`);
    }

    let riskLevel: StressRiskLevel = 'low';
    if (score >= STRESS_THRESHOLD_HIGH) {
      riskLevel = 'high';
    } else if (score >= STRESS_THRESHOLD_MEDIUM) {
      riskLevel = 'medium';
    }

    if (reasons.length === 0) {
      reasons.push('Jam kerja, tidur, dan suasana hati terpantau masih seimbang.');
    }

    return {
      riskLevel,
      score: Number(score.toFixed(2)),
      reasons,
      modelVersion: 'rules-v1',
    };
  }
}

export function evaluateStressRisk(input: StressRadarInput): StressRadarOutput {
  return new RuleBasedStressRadar().predict(input);
}
