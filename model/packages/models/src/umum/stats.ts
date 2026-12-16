/**
 * Statistik baku yang dipakai untuk menggantikan ambang tebakan.
 *  - Kuantil distribusi-t Student (dihitung, bukan tabel salinan) — untuk interval prediksi [prediksiT].
 *  - Batas pencilan Tukey (Q3 + 3·IQR, "far out") [tukey1977].
 */

/** ln Γ(x) — aproksimasi Lanczos (g = 7, n = 9). */
function lnGamma(x: number): number {
  const c = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
    12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
  ];
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lnGamma(1 - x);
  x -= 1;
  let a = c[0]!;
  const t = x + 7.5;
  for (let i = 1; i < 9; i++) a += c[i]! / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}

/** Pecahan berlanjut untuk beta tak lengkap (Lentz). */
function betacf(a: number, b: number, x: number): number {
  const FPMIN = 1e-300;
  let c = 1;
  let d = 1 - ((a + b) * x) / (a + 1);
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= 300; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((a + m2 - 1) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (a + b + m) * x) / ((a + m2) * (a + m2 + 1));
    d = 1 + aa * d;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c;
    if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-14) break;
  }
  return h;
}

/** Beta tak lengkap teregularisasi I_x(a, b). */
function betaInc(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(lnGamma(a + b) - lnGamma(a) - lnGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? (bt * betacf(a, b, x)) / a : 1 - (bt * betacf(b, a, 1 - x)) / b;
}

/** Fungsi distribusi kumulatif t Student. */
export function studentTCdf(t: number, df: number): number {
  const x = df / (df + t * t);
  const tail = 0.5 * betaInc(x, df / 2, 0.5);
  return t >= 0 ? 1 - tail : tail;
}

/** Kuantil t Student: nilai t dengan P(T ≤ t) = p. Bisection pada CDF. */
export function studentTQuantile(p: number, df: number): number {
  if (!(p > 0 && p < 1) || !(df > 0)) throw new Error("p harus (0,1), df > 0");
  let lo = -1e3;
  let hi = 1e3;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (studentTCdf(mid, df) < p) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/**
 * Ambang dalam satuan simpangan baku garis dasar untuk SATU pengamatan baru, memakai interval prediksi
 * normal: x̄ ± t(p, n−1)·s·√(1 + 1/n) [prediksiT]. Dengan sedikit sesi ambang otomatis melebar.
 *  - worse     : satu sisi 95%  → t(0,95, n−1)
 *  - muchWorse : batas 97,5%    → t(0,975, n−1) (setara batas atas interval prediksi dua sisi 95%)
 * Butuh n ≥ 2 (simpangan baku tidak terdefinisi untuk 1 data).
 */
export function predictionThresholds(n: number): { worse: number; muchWorse: number } {
  if (n < 2) throw new Error("garis dasar butuh ≥ 2 sesi");
  const k = Math.sqrt(1 + 1 / n);
  return { worse: studentTQuantile(0.95, n - 1) * k, muchWorse: studentTQuantile(0.975, n - 1) * k };
}

/** Kuartil (metode interpolasi linear, tipe 7). */
export function quantile(sorted: readonly number[], q: number): number {
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (pos - lo);
}

/**
 * Batas atas pencilan "far out" Tukey: Q3 + 3·IQR [tukey1977]. null bila data < 4 (kuartil tidak bermakna).
 */
export function tukeyFarOutUpper(values: readonly number[], minIqr = 0): number | null {
  if (values.length < 4) return null;
  const s = [...values].sort((a, b) => a - b);
  const q1 = quantile(s, 0.25);
  const q3 = quantile(s, 0.75);
  // minIqr = resolusi pengukuran: durasi yang terkuantisasi per frame bisa membuat IQR = 0, sehingga beda 1 frame
  // saja akan terhitung pencilan. IQR tidak boleh lebih kecil dari ketelitian alat ukurnya.
  return q3 + 3 * Math.max(q3 - q1, minIqr);
}

/** Kuantil normal baku & posisi batas far-out Tukey pada distribusi normal (0,6745 + 3·1,349 = 4,72). */
const Z_125 = -1.1503;
const Z_375 = -0.3186;
export const TUKEY_FAR_OUT_Z = 0.6745 + 3 * 1.349;
/** Batas dalam Tukey (Q3 + 1,5·IQR = definisi baku "pencilan") pada distribusi normal = μ + 2,70σ. */
export const TUKEY_INNER_Z = 0.6745 + 1.5 * 1.349;

/**
 * Jendela yang "jauh lebih tinggi dari bagian paling normal sesi itu", berturut-turut.
 *  - Pembanding = separuh jendela dengan nilai terendah (mata paling terbuka). [keputusan desain: menganggap
 *    minimal separuh tes mata dalam keadaan biasa; Tukey biasa gagal bila bagian menyimpang > 25%]
 *  - Batas = setara batas far out Tukey (μ + 4,72σ) yang diperkirakan dari pembanding [tukey1977]; butuh ≥ 4 jendela.
 *  - Hanya dihitung bila ≥ `minRun` jendela berturut-turut melewati batas (keadaan bertahan, bukan sesaat)
 *    [keputusan desain]. `null` pada values = jendela tidak sah (memutus urutan).
 */
export function sustainedHighWindows(values: ReadonlyArray<number | null>, minRun: number, fenceZ = TUKEY_INNER_Z): { fence: number | null; flagged: boolean[] } {
  const ok = values.filter((v): v is number => v !== null).sort((a, b) => a - b);
  const none = { fence: null, flagged: values.map(() => false) };
  if (ok.length < 8) return none;
  const med = quantile(ok, 0.5);
  const ref = ok.filter((v) => v <= med);
  if (ref.length < 4) return none;
  // Separuh bawah distribusi normal: kuartilnya = persentil 12,5 & 37,5 (z −1,150 & −0,319) → IQR = 0,831σ.
  // Dari situ diperkirakan pusat (μ) & sebaran (σ) keadaan normal, lalu batas ditaruh di tempat batas "far out"
  // Tukey berada pada distribusi normal penuh: Q3 + 3·IQR = μ + 4,72σ [tukey1977]. Tanpa koreksi ini batasnya
  // hanya ±2,2σ dan simulasi memberi peringatan palsu pada 13–26% sesi normal.
  const q1 = quantile(ref, 0.25);
  const q3 = quantile(ref, 0.75);
  const sigma = (q3 - q1) / (Z_375 - Z_125);
  const mu = q3 - Z_375 * sigma;
  const fence = mu + fenceZ * sigma;
  const above = values.map((v) => v !== null && v > fence);
  const flagged = values.map(() => false);
  let i = 0;
  while (i < above.length) {
    if (!above[i]) { i++; continue; }
    let j = i;
    while (j < above.length && above[j]) j++;
    if (j - i >= minRun) for (let k = i; k < j; k++) flagged[k] = true;
    i = j;
  }
  return { fence, flagged };
}
