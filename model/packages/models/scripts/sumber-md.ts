/** Bangkitkan docs/sumber-ambang.md dari konstanta & SOURCES (satu sumber kebenaran). */
import { writeFileSync } from "node:fs";
import { NOTIFICATION_RULES, PHQ4_THRESHOLDS, RULES, SOURCES, TENAGA_THRESHOLDS, WEEKLY_RULES, type SourceKey } from "../src";

const L: string[] = [];
const ref = (ks: readonly SourceKey[]) => ks.map((k) => `[${k}](#${k.toLowerCase()})`).join(", ");
const table = (title: string, rows: Record<string, { value: number; source: readonly SourceKey[] }>, note: Record<string, string>) => {
  L.push(`## ${title}`, "", "| Ambang | Nilai | Arti | Sumber |", "|---|---|---|---|");
  for (const [k, r] of Object.entries(rows)) L.push(`| \`${k}\` | ${r.value} | ${note[k] ?? ""} | ${ref(r.source)} |`);
  L.push("");
};
L.push("# Ambang & sumbernya — Narik Waras", "", "> Dibangkitkan dari kode (`packages/models/src/umum/sumber.ts` + konstanta). Jangan diubah manual: jalankan `npm run sumber -w @narik-waras/models`.", "> Jenis sumber: **ilmiah** · **resmi** · **statistik** · **berita** · **desain** (keputusan produk, bukan klaim ilmiah).", "");
table("Indikator Tenaga", TENAGA_THRESHOLDS, {
  kssRed: "KSS ≥ nilai → merah", kssYellow: "KSS = nilai → kuning", sleepRedBelow: "tidur < nilai jam → merah",
  sleepYellowBelow: "tidur < nilai jam → kuning", muchWorseZ: "Tes Reaksi / Cek Mata z ≥ nilai → 'jauh lebih buruk'",
});
table("Prediksi Pikiran — faktor", RULES, {
  moodHeavy: "suasana hati ≥ nilai = pikiran berat (label)", longDayHours: "narik > nilai jam sehari", longWeekHours: "narik ≥ nilai jam dalam 7 hari",
  shortSleepHours: "tidur < nilai jam", noDayOffDays: "≥ nilai hari berturut-turut narik", manyTriggers: "≥ nilai pemicu sekaligus",
});
L.push("Model per pengguna dipakai hanya bila batas bawah 95% AUC validasi silang > 0,5 ([hanley1982](#hanley1982)). Tingkat dari model: tinggi = peluang ≥ 0,5; sedang = di atas rata-rata pribadi ([logistik](#logistik)). Tingkat dari aturan (tinggi = pikiran hari ini berat + ≥ 1 faktor lain; sedang = ≥ 1 faktor) = **keputusan produk** ([produk](#produk)).", "");
table("PHQ-4", PHQ4_THRESHOLDS, { depression: "PHQ-2 ≥ nilai → positif", anxiety: "GAD-2 ≥ nilai → positif", minIntervalDays: "jarak minimal antar-penawaran (hari)" });
table("Peringatan Waras", NOTIFICATION_RULES, {
  maxContinuousMinutes: "narik berturut-turut (menit) → wajib istirahat", minBreakMinutes: "istirahat sah minimal (menit)",
  defaultDailyLimitHours: "batas harian bawaan (jam)", warnLeadMinutes: "peringatan dini sebelum 4 jam / batas (menit)",
  checkinLeadMinutes: "pengingat Cek Waras sebelum berangkat (menit)",
});
table("Ringkasan pekan & wawasan", WEEKLY_RULES, {
  defaultDailyLimitHours: "batas harian (jam)", minSleepHours: "tidur cukup (jam)", consecutiveDaysOver: "hari berturut-turut tanpa libur",
  heavyMood: "suasana hati ≥ nilai = pikiran berat", alpha: "ambang p (dibagi jumlah wawasan)",
});
L.push("## Daftar sumber", "");
for (const [k, s] of Object.entries(SOURCES)) {
  L.push(`### ${k}`, `**${s.kind}** · dicek ${s.checked}`, "", s.cite, "", `Dipakai: ${s.finding}`, ...("url" in s && s.url ? ["", s.url] : []), "");
}
writeFileSync(new URL("../../../docs/sumber-ambang.md", import.meta.url), L.join("\n"), "utf8");
console.log("docs/sumber-ambang.md diperbarui");
