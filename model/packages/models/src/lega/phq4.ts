/**
 * PHQ-4 ("Cek pikiran 1 menit", opsional) — NARIK-WARAS-FINAL.md bag. 7.4.
 * Alat PENAPISAN, bukan diagnosis. Tidak memuat butir bunuh diri → bukan alat deteksi krisis.
 *
 * Susunan: PHQ-4 = GAD-2 (butir 1–2, cemas) + PHQ-2 (butir 3–4, depresi) [kroenke2009].
 * Skor tiap butir 0–3, periode 2 minggu terakhir [kroenke2003].
 * Subskala ≥ 3 = positif penapisan → disarankan pemeriksaan/percakapan lanjut:
 *   - PHQ-2 ≥ 3: sens. 83%, spes. 92% untuk depresi mayor [kroenke2003]
 *   - GAD-2 ≥ 3: sens. 0,76, spes. 0,81 untuk GAD (meta-analisis) [plummer2016]
 *   - di populasi umum, skor 3 ≈ persentil 93–95 [lowe2010]
 * Kategori total 0–2/3–5/6–8/9–12 yang sering dikutip TIDAK dipakai: belum bisa kami cocokkan ke naskah asli.
 *
 * Kalimat bahasa Indonesia:
 *   - Butir 3–4 (PHQ-2): Tabel 1 terjemahan maju-mundur Dian dkk. 2022 [dian2022].
 *   - Butir 1–2 (GAD-2), kalimat pengantar & pilihan jawaban: halaman skrining Puskesmas Pesanggrahan
 *     [pkmPesanggrahan] — halaman itu TIDAK menyebut sumber terjemahan. Makna pilihan "kurang/lebih dari 1 minggu"
 *     sejalan dengan adaptasi GAD-7 Indonesia ("lebih dari separuh 2 minggu") [budikayanti2019].
 *   ⚠ Belum ada PHQ-4 dewasa bahasa Indonesia tervalidasi yang bisa kami akses. Ganti teks di sini bila tim
 *     mendapat terjemahan resmi (mis. dari penulis Budikayanti 2019 / FKUI).
 */
import type { SourceKey } from "../umum/sumber";

export interface Phq4Item {
  id: "cemas_1" | "cemas_2" | "depresi_1" | "depresi_2";
  text: string;
  scale: "GAD-2" | "PHQ-2";
  source: SourceKey;
}

export const PHQ4_STEM = { text: "Dalam 2 minggu terakhir, seberapa sering Anda…", source: "pkmPesanggrahan" as SourceKey };

export const PHQ4_ITEMS: readonly [Phq4Item, Phq4Item, Phq4Item, Phq4Item] = [
  { id: "cemas_1", text: "merasa gugup, cemas, atau gelisah?", scale: "GAD-2", source: "pkmPesanggrahan" },
  { id: "cemas_2", text: "tidak mampu mengendalikan rasa khawatir?", scale: "GAD-2", source: "pkmPesanggrahan" },
  { id: "depresi_1", text: "kurang tertarik atau kurang suka dalam melakukan apapun?", scale: "PHQ-2", source: "dian2022" },
  { id: "depresi_2", text: "merasa murung, pilu, atau putus asa?", scale: "PHQ-2", source: "dian2022" },
];

/** Skor 0–3 sesuai instrumen asli [kroenke2003]; kalimat dari [pkmPesanggrahan]. */
export const PHQ4_OPTIONS = [
  { score: 0, text: "Tidak sama sekali" },
  { score: 1, text: "Kurang dari 1 (satu) minggu" },
  { score: 2, text: "Lebih dari 1 (satu) minggu" },
  { score: 3, text: "Hampir setiap hari" },
] as const;

export const PHQ4_THRESHOLDS = Object.freeze({
  /** PHQ-2 (depresi) ≥ ini → positif. */
  depression: { value: 3, source: ["kroenke2003", "lowe2010"] as SourceKey[] },
  /** GAD-2 (cemas) ≥ ini → positif. */
  anxiety: { value: 3, source: ["plummer2016", "lowe2010"] as SourceKey[] },
  /** Jarak minimal antar-penawaran (hari) = periode ingatan instrumen "2 minggu terakhir". */
  minIntervalDays: { value: 14, source: ["kroenke2003"] as SourceKey[] },
});

export type Phq4Answers = [number | null, number | null, number | null, number | null];

export interface Phq4Result {
  /** false bila ada butir dilewati → skor tidak dihitung (instrumen butuh keempat butir). */
  complete: boolean;
  anxiety: number | null;
  depression: number | null;
  total: number | null;
  anxietyPositive: boolean;
  depressionPositive: boolean;
  /** "lanjut" = salah satu subskala positif → tawarkan rujukan; "tidak_menonjol" = keduanya < 3. */
  outcome: "lanjut" | "tidak_menonjol" | "belum_lengkap";
  sources: SourceKey[];
}

export function scorePhq4(answers: Phq4Answers): Phq4Result {
  const valid = answers.every((a) => a !== null && Number.isInteger(a) && a >= 0 && a <= 3);
  if (!valid) {
    return { complete: false, anxiety: null, depression: null, total: null, anxietyPositive: false, depressionPositive: false, outcome: "belum_lengkap", sources: [] };
  }
  const [c1, c2, d1, d2] = answers as [number, number, number, number];
  const anxiety = c1 + c2;
  const depression = d1 + d2;
  const anxietyPositive = anxiety >= PHQ4_THRESHOLDS.anxiety.value;
  const depressionPositive = depression >= PHQ4_THRESHOLDS.depression.value;
  return {
    complete: true,
    anxiety,
    depression,
    total: anxiety + depression,
    anxietyPositive,
    depressionPositive,
    outcome: anxietyPositive || depressionPositive ? "lanjut" : "tidak_menonjol",
    sources: ["kroenke2009", ...PHQ4_THRESHOLDS.anxiety.source, ...PHQ4_THRESHOLDS.depression.source],
  };
}

/** Teks hasil (tanpa istilah diagnosis). Tombol rujukan memakai HELP_CONTACTS (@narik-waras/shared). */
export const PHQ4_RESULT_TEXT = {
  lanjut:
    "Jawabanmu menunjukkan beban pikiran yang cukup sering dalam 2 minggu terakhir. Ini bukan diagnosis, tapi tanda baik untuk ngobrol dengan orang yang paham: puskesmas, atau Healing119 (telepon 119, pilih 8).",
  tidak_menonjol:
    "Makasih sudah mengisi. Dari jawabanmu, beban pikiran 2 minggu terakhir tidak menonjol. Kalau sewaktu-waktu terasa berat, Lega dan Butuh Bantuan selalu ada.",
  belum_lengkap: "Keempat pertanyaan perlu dijawab supaya hasilnya bisa dihitung. Boleh dilewati kapan saja.",
  disclaimer: "Cek ini hanya penapisan awal, bukan diagnosis.",
};

export interface Phq4OfferInput {
  /** Indikator Pikiran hari ini (dari `pikiranIndicator`). */
  pikiranToday: "hijau" | "kuning" | "merah" | null;
  /** Tanggal pengisian terakhir (YYYY-MM-DD) atau null. */
  lastTakenDate: string | null;
  /** Hari ini (YYYY-MM-DD). */
  today: string;
  /** Ada tanda krisis aktif → jalur krisis, bukan kuesioner. */
  crisisActive: boolean;
}

const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);

/**
 * Tawarkan PHQ-4 otomatis?
 * - Pemicu: Indikator Pikiran MERAH hari ini [produk; aturan merah bersumber dari skala suasana hati aplikasi].
 * - Tidak bila sudah diisi < 14 hari lalu (periode ingatan instrumen) [kroenke2003].
 * - Tidak saat krisis aktif (Butuh Bantuan didahulukan).
 * Pengguna tetap boleh membuka sendiri kapan saja dari Lega.
 */
export function shouldOfferPhq4(i: Phq4OfferInput): { offer: boolean; reason: string } {
  if (i.crisisActive) return { offer: false, reason: "krisis_aktif" };
  if (i.lastTakenDate && daysBetween(i.lastTakenDate, i.today) < PHQ4_THRESHOLDS.minIntervalDays.value) {
    return { offer: false, reason: "baru_diisi" };
  }
  if (i.pikiranToday === "merah") return { offer: true, reason: "pikiran_merah" };
  return { offer: false, reason: "tidak_ada_pemicu" };
}
