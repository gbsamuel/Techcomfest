/**
 * Hook Pikiran — LOGIKA SAJA (B yang mendesain Beranda & kartu Prediksi Pikiran).
 *
 *   const { indicator, prediction, text } = usePikiran(records);
 *   indicator  → "hijau" | "kuning" | "merah" (Indikator Pikiran hari ini)
 *   prediction → { level, probability, method: "aturan"|"model", factors }
 *   text       → kalimat siap tampil, mis. "Besok pikiranmu kemungkinan berat (dari pola pribadimu), karena …"
 *
 * `records` dari `dailyRecordsFrom(...)` (@narik-waras/shared); sebaiknya di-memo.
 * Klaim di UI: "perkiraan", bukan diagnosis. Hindari kata "stres/depresi/cemas" di layar.
 */
import { useMemo } from "react";
import { explainPrediction, pikiranIndicator, predictPikiranTomorrow, type DailyRecord } from "@narik-waras/models";

export function usePikiran(records: readonly DailyRecord[] | null) {
  return useMemo(() => {
    if (!records || records.length === 0) return { indicator: null, prediction: null, text: null };
    const prediction = predictPikiranTomorrow(records);
    const today = records[records.length - 1]!;
    const indicator = pikiranIndicator(today.mood, today.triggerCount, prediction.level === "tinggi");
    return { indicator, prediction, text: explainPrediction(prediction) };
  }, [records]);
}

export type UsePikiran = ReturnType<typeof usePikiran>;
