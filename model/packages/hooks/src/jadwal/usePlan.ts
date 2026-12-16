/**
 * Hook Jadwal Waras — LOGIKA SAJA (B yang mendesain tampilan Jadwal Besok & Minggu).
 *
 *   const { plan, lines, validate } = usePlan(input);
 *   plan.blocks  → narik / istirahat / tidur (Date start–end + kode alasan)
 *   plan.drowsyWindows → arsiran zona ngantuk berat di peta aktivitas
 *   lines        → kalimat penjelasan siap tampil (template; penjelasan panjang lewat Kawan Waras)
 *   validate(blokYangDigeser) → daftar pelanggaran batas keras (untuk Jadwal Minggu Depan yang bisa digeser)
 *
 * `input` sebaiknya di-memo (useMemo) supaya jadwal tidak dihitung ulang tiap render.
 */
import { useCallback, useMemo } from "react";
import { buildPlan, explainPlan, validatePlan, type Plan, type PlanBlock, type PlanInput, type PlanViolation } from "@narik-waras/models";

export function usePlan(input: PlanInput | null) {
  const plan: Plan | null = useMemo(() => (input ? buildPlan(input) : null), [input]);
  const lines = useMemo(() => (plan ? explainPlan(plan) : []), [plan]);
  const validate = useCallback(
    (blocks: readonly PlanBlock[]): PlanViolation[] =>
      plan ? validatePlan(blocks, { capHours: plan.capHours, drowsyWindows: plan.drowsyWindows, nextStart: plan.nextStart }) : [],
    [plan],
  );
  return { plan, lines, validate };
}

export type UsePlan = ReturnType<typeof usePlan>;
