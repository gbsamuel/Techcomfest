/**
 * Penyamaran data sebelum teks dikirim ke Gemini paket gratis (data yang dikirim dapat dipakai
 * Google — NARIK-WARAS-FINAL.md bag. 9). Menghapus pola identitas yang umum; tidak sempurna
 * (nama tanpa sapaan tidak tertangkap) → tetap kirim seminimal mungkin.
 */

const RULES: Array<[RegExp, string]> = [
  // email
  [/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email]"],
  // nomor telepon Indonesia: 08xx / +62 / 62, dengan pemisah opsional
  [/(\+?62|0)8[\d\s-]{7,13}\d/g, "[nomor]"],
  // angka panjang lain (NIK, rekening, dll.)
  [/\b\d{10,}\b/g, "[angka]"],
  // plat nomor: H 1234 AB, B1234XYZ
  [/\b[A-Z]{1,2}\s?\d{1,4}\s?[A-Z]{1,3}\b/g, "[plat]"],
  // alamat: Jl./Jalan/Gang/Gg./Perum + sampai 3 kata berikutnya
  [/\b(jl\.?|jln\.?|jalan|gang|gg\.?|perum(ahan)?|komplek|kompleks)\s+[\w.]+(\s+[\w.]+){0,2}/gi, "[alamat]"],
  // jumlah uang (pendapatan tidak dicatat & tidak perlu dikirim)
  [/\brp\.?\s?[\d.,]+(\s?(rb|ribu|jt|juta|k))?/gi, "[jumlah uang]"],
  [/\b\d+([.,]\d+)?\s?(rb|ribu|jt|juta)\b/gi, "[jumlah uang]"],
  // nama setelah sapaan: Pak Budi, Bu Sri, Mas Joko, Mbak Rina, Bang Ucok, Kak Dewi
  [/\b([Pp]ak|[Bb]u|[Bb]apak|[Ii]bu|[Mm]as|[Mm]bak|[Bb]ang|[Kk]ak|[Oo]m|[Tt]ante)\s+[A-Z][a-z]+/g, "$1 [nama]"],
];

export function redact(text: string): string {
  let out = text;
  for (const [re, rep] of RULES) out = out.replace(re, rep);
  return out;
}
