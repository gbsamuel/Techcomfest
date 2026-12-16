/**
 * DATA CONTOH untuk akun demo juri & pengujian — BUKAN data nyata. Wajib diberi label "contoh" di UI.
 *
 * Dibangkitkan dengan seed tetap (hasil sama setiap kali). Polanya SENGAJA dibuat:
 * narik panjang + tidur pendek + tanpa libur + pemicu → suasana hati besoknya cenderung berat.
 * Tujuannya memperlihatkan cara kerja Prediksi Pikiran, bukan membuktikan pola itu benar pada ojol.
 */
import type { DailyRecord, Mood } from "./pikiran";

/** PRNG deterministik (mulberry32). */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export interface DemoOptions {
  days: number;
  seed: number;
  /** Tanggal hari terakhir (bawaan: hari ini). */
  endDate: Date;
}

export function generateDemoHistory(options: Partial<DemoOptions> = {}): DailyRecord[] {
  const { days = 30, seed = 2027, endDate = new Date() } = options;
  const r = rng(seed);
  const out: DailyRecord[] = [];
  let consecutive = 0;
  let pressure = 0; // "beban" tersembunyi yang menumpuk
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate() - i);
    const dayIndex = days - 1 - i;
    // Libur kira-kira seminggu sekali, kecuali minggu ke-3 (sengaja tanpa libur).
    const dayOff = dayIndex % 7 === 6 && !(dayIndex >= 14 && dayIndex < 21);
    const workHours = dayOff ? 0 : Math.round((7 + r() * 5) * 2) / 2; // 7–12 jam
    const sleepHours = Math.round((dayOff ? 7.5 + r() * 1.5 : 5 + r() * 3) * 2) / 2; // 5–8 jam
    consecutive = dayOff ? 0 : consecutive + 1;
    const triggerCount = r() < 0.25 + (workHours > 10 ? 0.25 : 0) ? 1 + Math.floor(r() * 2) : 0;

    // Suasana hati hari ini dipengaruhi beban yang menumpuk dari hari-hari sebelumnya.
    const moodScore = 2 + 1.4 * pressure + (r() - 0.5) * 1.2;
    const mood = Math.max(1, Math.min(5, Math.round(moodScore))) as Mood;
    out.push({ date: iso(d), workHours, sleepHours, mood, triggerCount, consecutiveWorkDays: consecutive });

    // Beban untuk BESOK: narik panjang, tidur pendek, tanpa libur, pemicu → naik; libur → turun.
    pressure =
      0.35 * pressure +
      0.35 * Math.max(0, workHours - 9) +
      0.45 * Math.max(0, 6.5 - sleepHours) +
      0.12 * Math.max(0, consecutive - 4) +
      0.3 * triggerCount -
      (dayOff ? 0.8 : 0);
    pressure = Math.max(0, pressure);
  }
  return out;
}
