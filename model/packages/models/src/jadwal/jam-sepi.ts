/**
 * Jam sepi pribadi — logika murni.
 *
 * Sumber utama: TANDAAN PENGEMUDI sendiri (saat daftar + konfirmasi mingguan). Tidak ada data
 * publik jam ramai ojol per jam [gap], dan web tidak bisa membaca data aplikasi ojol.
 * Penyempurna (opsional): rentang order saat Jeda (sedikit/sedang/banyak) atau angka order
 * lewat Kawan Waras → sistem hanya MENGUSULKAN perubahan, pengemudi yang memutuskan.
 * (NARIK-WARAS-FINAL.md bag. 7.3 lapisan 2)
 */
import { fisherExact } from "../mingguan/mingguan";

export type OrderLevel = "sedikit" | "sedang" | "banyak";

export interface BlockLog {
  /** Jam mulai blok (0–23). */
  hour: number;
  /** Rentang order (opsional). */
  level?: OrderLevel | null;
  /** Jumlah order (opsional, dari Kawan Waras). */
  orders?: number | null;
  /** Lama blok dalam jam (untuk order per jam bila angka diisi). Bawaan 1. */
  hours?: number;
}

export interface QuietHoursSuggestion {
  hour: number;
  action: "tambah" | "hapus";
  /** Kalimat siap tampil. */
  reason: string;
  /** Banyak catatan pendukung. */
  evidence: number;
}

export interface SuggestOptions {
  /** Ambang p sebelum koreksi Bonferroni [fisher, bonferroni]. */
  alpha: number;
}

export const SUGGEST_DEFAULTS: Readonly<SuggestOptions> = Object.freeze({ alpha: 0.05 });

const quartile = (sorted: number[], q: number) => {
  if (!sorted.length) return null;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (pos - lo);
};

/**
 * Label per catatan: rentang yang diisi pengemudi dipakai langsung. Kalau hanya ada angka order,
 * dipakai KUARTIL PRIBADI order/jam: 25% teratas = banyak, 25% terbawah = sedikit
 * (tidak ada angka karangan seperti "1,25×").
 */
export function labelLogs(logs: readonly BlockLog[]): Array<{ hour: number; level: OrderLevel }> {
  const rates = logs
    .filter((l) => l.level == null && l.orders != null)
    .map((l) => l.orders! / Math.max(0.25, l.hours ?? 1)) // 0,25 jam = batas bawah teknis agar tidak membagi ~0
    .sort((a, b) => a - b);
  const q1 = quartile(rates, 0.25);
  const q3 = quartile(rates, 0.75);
  const out: Array<{ hour: number; level: OrderLevel }> = [];
  for (const l of logs) {
    if (l.level) out.push({ hour: l.hour, level: l.level });
    else if (l.orders != null && q1 !== null && q3 !== null && rates.length >= 4) {
      const r = l.orders / Math.max(0.25, l.hours ?? 1);
      out.push({ hour: l.hour, level: r >= q3 ? "banyak" : r <= q1 ? "sedikit" : "sedang" });
    }
  }
  return out;
}

/**
 * Usulan perubahan jam sepi dari catatan order. Tidak pernah mengubah sendiri.
 * Diusulkan hanya bila proporsi catatan "banyak" (untuk menghapus) atau "sedikit" (untuk menambah) di jam itu
 * BERBEDA BERMAKNA dibanding jam-jam lain milik pengemudi itu sendiri: uji eksak Fisher dua sisi, ambang
 * α dibagi banyaknya jam yang diuji (Bonferroni) [fisher, bonferroni]. Tidak ada "minimal 3 catatan" atau "2/3"
 * karangan — data sedikit tidak akan pernah bermakna.
 */
export function suggestQuietHourChanges(
  markedQuietHours: readonly number[],
  logs: readonly BlockLog[],
  options: Partial<SuggestOptions> = {},
): QuietHoursSuggestion[] {
  const o = { ...SUGGEST_DEFAULTS, ...options };
  const marked = new Set(markedQuietHours);
  const labeled = labelLogs(logs);
  const hours = [...new Set(labeled.map((l) => l.hour))].sort((a, b) => a - b);
  const alpha = o.alpha / Math.max(1, hours.length);
  const out: QuietHoursSuggestion[] = [];
  const hh = (h: number) => `${String(h).padStart(2, "0")}.00`;
  for (const hour of hours) {
    const target: OrderLevel = marked.has(hour) ? "banyak" : "sedikit";
    const here = labeled.filter((l) => l.hour === hour);
    const rest = labeled.filter((l) => l.hour !== hour);
    const a = here.filter((l) => l.level === target).length;
    const b = here.length - a;
    const c = rest.filter((l) => l.level === target).length;
    const d = rest.length - c;
    if (!here.length || !rest.length || a / here.length <= c / Math.max(1, rest.length)) continue;
    if (fisherExact(a, b, c, d) >= alpha) continue;
    out.push(
      marked.has(hour)
        ? { hour, action: "hapus", evidence: here.length, reason: `${a} dari ${here.length} catatan jam ${hh(hour)} ordermu banyak. Masih sepi?` }
        : { hour, action: "tambah", evidence: here.length, reason: `${a} dari ${here.length} catatan jam ${hh(hour)} ordermu sedikit. Tandai sebagai jam sepi?` },
    );
  }
  return out;
}

/** true bila jam (desimal) termasuk jam sepi yang ditandai. */
export function isQuietAt(markedQuietHours: readonly number[], hourDecimal: number): boolean {
  return markedQuietHours.includes(Math.floor(((hourDecimal % 24) + 24) % 24));
}
