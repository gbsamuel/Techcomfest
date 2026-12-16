/**
 * Indikator TENAGA (hijau / kuning / merah) — NARIK-WARAS-FINAL.md bag. 7.1.
 * Setiap ambang menyebut kunci sumber di `sumber.ts`. Tidak ada angka tanpa sumber.
 *
 * Masukan dari Cek Waras pagi (atau saat Jeda): kantuk (KSS 1–9), lama tidur, hasil Tes Reaksi &
 * Cek Mata dibanding garis dasar pribadi.
 *
 * ATURAN (urut, yang paling berat menang):
 *  MERAH bila salah satu:
 *   - KSS ≥ 7                                   [ingre2014, anderson2023]
 *   - tidur < 5 jam                             [tefft2016: 4–5 jam → 4,3× risiko tabrakan ≈ kadar alkohol 0,08]
 *   - Tes Reaksi DAN Cek Mata sama-sama "jauh lebih buruk" dari biasanya (dua tanda objektif terpisah)
 *       ambang "jauh lebih buruk" = z ≥ 1,96 terhadap garis dasar pribadi [normal95];
 *       menggabungkan dua tanda = keputusan produk [produk] (bag. 7.1)
 *  KUNING bila salah satu:
 *   - KSS = 6 ("ada sedikit tanda ngantuk")     [kssAnchors, anderson2023]
 *   - tidur 5 sampai < 7 jam                    [tefft2016: 1,3–1,9×; watson2015: dewasa ≥ 7 jam]
 *   - salah satu dari Tes Reaksi / Cek Mata "jauh lebih buruk"         [normal95]
 *   - tanda jelas dari kamera: mata terpejam JAUH lebih lama dari episode lain di sesi itu (pencilan Tukey)
 *     [tukey1977, alvaro2016]. Menguap & kepala terangguk TIDAK dipakai (ambang deteksinya belum bersumber;
 *     "head dropping down" tidak memprediksi kejadian berat di anderson2023).
 *  HIJAU bila KSS ≤ 5 DAN tidur ≥ 7 jam DAN tidak ada tanda di atas.
 *  BELUM DIKETAHUI bila KSS atau tidur tidak ada → tidak pernah ditebak hijau.
 *
 * Aturan keselamatan Cek Mata (bag. 7.1): Cek Mata hanya boleh MENAIKKAN kewaspadaan. Hasil mata yang
 * baik tidak pernah membuat Tenaga hijau — hijau hanya dari KSS & tidur.
 */
import type { SourceKey } from "../umum/sumber";

export type TenagaLevel = "hijau" | "kuning" | "merah";

export const TENAGA_THRESHOLDS = Object.freeze({
  /** KSS ≥ ini → merah. */
  kssRed: { value: 7, source: ["ingre2014", "anderson2023"] as SourceKey[] },
  /** KSS = ini → kuning ("some signs of sleepiness"). */
  kssYellow: { value: 6, source: ["kssAnchors", "anderson2023"] as SourceKey[] },
  /** Tidur < ini (jam) → merah. */
  sleepRedBelow: { value: 5, source: ["tefft2016"] as SourceKey[] },
  /** Tidur < ini (jam) → kuning. */
  sleepYellowBelow: { value: 7, source: ["tefft2016", "watson2015"] as SourceKey[] },
  /** z terhadap garis dasar pribadi untuk "jauh lebih buruk". */
  muchWorseZ: { value: 1.96, source: ["normal95"] as SourceKey[] },
});

export type ObjectiveStatus = "no_baseline" | "normal" | "worse" | "much_worse";

export interface TenagaInput {
  /** KSS 1–9; null = tidak diisi. */
  kss: number | null;
  /** Lama tidur malam terakhir (jam); null = tidak tercatat. */
  sleepHours: number | null;
  /** Hasil `compareToBaseline` Tes Reaksi; null = tes tidak dijalankan. */
  pvt?: ObjectiveStatus | null;
  /** Cek Mata — hanya dipakai bila kualitas rekaman "ok". */
  eye?: {
    quality: "ok" | "poor";
    /** Hasil `compareEyeToBaseline`. */
    baseline: ObjectiveStatus;
    /** Jumlah mata terpejam ≥ 2 dtk. */
    longClosureCount: number;
    /** Lama mata menyayu di tengah tes (ms); null/0 = tidak ada. */
    menyayuMs?: number | null;
    /** Jumlah kepala terangguk. */
    nodCount: number;
  } | null;
}

export type TenagaReason =
  | "KSS_NGANTUK_BERAT"
  | "KSS_ADA_TANDA_NGANTUK"
  | "TIDUR_SANGAT_PENDEK"
  | "TIDUR_KURANG_7_JAM"
  | "REAKSI_JAUH_LEBIH_LAMBAT"
  | "MATA_JAUH_LEBIH_LELAH"
  | "MATA_TERPEJAM_LAMA"
  | "MATA_MENYAYU"
  | "KEPALA_TERANGGUK";

export const TENAGA_REASON_TEXT: Record<TenagaReason, string> = {
  KSS_NGANTUK_BERAT: "kamu merasa ngantuk berat",
  KSS_ADA_TANDA_NGANTUK: "ada tanda ngantuk",
  TIDUR_SANGAT_PENDEK: "tidurmu kurang dari 5 jam",
  TIDUR_KURANG_7_JAM: "tidurmu kurang dari 7 jam",
  REAKSI_JAUH_LEBIH_LAMBAT: "reaksimu jauh lebih lambat dari biasanya",
  MATA_JAUH_LEBIH_LELAH: "matamu jauh lebih lelah dari biasanya",
  MATA_TERPEJAM_LAMA: "matamu sempat terpejam lama",
  MATA_MENYAYU: "matamu menyayu di tengah tes",
  KEPALA_TERANGGUK: "kepalamu sempat terangguk",
};

/** Saran tetap per tingkat (bag. 8). Tidak ada saran menambah jam. */
export const TENAGA_ADVICE: Record<TenagaLevel, string> = {
  merah: "Jangan berangkat dulu. Tidur 20 menit, lalu cek lagi.",
  kuning: "Istirahat 20 menit dulu sebelum jalan, dan istirahat lebih sering hari ini.",
  hijau: "Tenagamu cukup. Tetap istirahat sesuai jadwal.",
};

export interface TenagaResult {
  /** null = belum bisa dinilai (KSS atau tidur tidak ada, dan tidak ada tanda kuning/merah). */
  level: TenagaLevel | null;
  reasons: TenagaReason[];
  /** Sumber yang dipakai untuk keputusan ini (untuk layar "kenapa?" & juri). */
  sources: SourceKey[];
}

export function assessTenaga(input: TenagaInput): TenagaResult {
  const T = TENAGA_THRESHOLDS;
  const red: TenagaReason[] = [];
  const yellow: TenagaReason[] = [];
  const src = new Set<SourceKey>();
  const use = (s: SourceKey[]) => s.forEach((k) => src.add(k));

  if (input.kss !== null) {
    if (input.kss >= T.kssRed.value) (red.push("KSS_NGANTUK_BERAT"), use(T.kssRed.source));
    else if (input.kss >= T.kssYellow.value) (yellow.push("KSS_ADA_TANDA_NGANTUK"), use(T.kssYellow.source));
  }
  if (input.sleepHours !== null) {
    if (input.sleepHours < T.sleepRedBelow.value) (red.push("TIDUR_SANGAT_PENDEK"), use(T.sleepRedBelow.source));
    else if (input.sleepHours < T.sleepYellowBelow.value) (yellow.push("TIDUR_KURANG_7_JAM"), use(T.sleepYellowBelow.source));
  }

  const pvtBad = input.pvt === "much_worse";
  const eye = input.eye && input.eye.quality === "ok" ? input.eye : null;
  const eyeBad = eye?.baseline === "much_worse";
  if (pvtBad && eyeBad) {
    red.push("REAKSI_JAUH_LEBIH_LAMBAT", "MATA_JAUH_LEBIH_LELAH");
    use([...T.muchWorseZ.source, "produk"]);
  } else {
    if (pvtBad) (yellow.push("REAKSI_JAUH_LEBIH_LAMBAT"), use(T.muchWorseZ.source));
    if (eyeBad) (yellow.push("MATA_JAUH_LEBIH_LELAH"), use(T.muchWorseZ.source));
  }
  if (eye && eye.longClosureCount > 0) (yellow.push("MATA_TERPEJAM_LAMA"), use(["tukey1977", "alvaro2016"]));
  if (eye && (eye.menyayuMs ?? 0) > 0) (yellow.push("MATA_MENYAYU"), use(["tukey1977", "produk"]));

  if (red.length) return { level: "merah", reasons: [...red, ...yellow], sources: [...src] };
  if (yellow.length) return { level: "kuning", reasons: yellow, sources: [...src] };
  // Hijau hanya bila KSS & tidur sama-sama diketahui dan baik (Cek Mata tidak bisa membuat hijau).
  if (input.kss !== null && input.sleepHours !== null) {
    use(["kssAnchors", "watson2015"]);
    return { level: "hijau", reasons: [], sources: [...src] };
  }
  return { level: null, reasons: [], sources: [] };
}

/** Kalimat penjelasan, mis. "Tenaga kuning karena tidurmu kurang dari 7 jam dan ada tanda ngantuk." */
export function explainTenaga(r: TenagaResult): string {
  if (r.level === null) return "Tenaga belum bisa dinilai. Isi jam tidur dan rasa kantukmu dulu.";
  const why = r.reasons.map((x) => TENAGA_REASON_TEXT[x]);
  const reason = why.length > 1 ? `${why.slice(0, -1).join(", ")} dan ${why[why.length - 1]}` : why[0];
  return `Tenaga ${r.level}${reason ? ` karena ${reason}` : ""}. ${TENAGA_ADVICE[r.level]}`;
}
