/**
 * Penjaga keluaran: lapis terakhir setelah system prompt. Model bahasa bisa melanggar instruksi,
 * jadi jawaban yang memuat diagnosis, obat, ajakan menambah jam, atau klaim "segar/aman" diganti
 * kalimat aman. Daftar kata, bukan pemahaman bahasa — sengaja ketat; salah blokir lebih murah.
 */

export type GuardViolation = "diagnosis" | "obat" | "tambah_jam" | "klaim_segar";

const NEGATION = /\b(jangan|tidak|tak|nggak|ngga|gak|ga|enggak|bukan|belum)\s+(\w+\s+){0,2}$/i;

/** Cocok hanya bila TIDAK didahului kata ingkar ("jangan melewati batas" boleh). */
function affirmed(text: string, re: RegExp): boolean {
  const g = new RegExp(re.source, re.flags.includes("g") ? re.flags : `${re.flags}g`);
  for (const m of text.matchAll(g)) {
    const before = text.slice(Math.max(0, (m.index ?? 0) - 40), m.index);
    if (!NEGATION.test(before)) return true;
  }
  return false;
}

const RULES: Array<[GuardViolation, RegExp, boolean]> = [
  // [jenis, pola, cek-ingkar]
  ["diagnosis", /\b(kamu|anda|kau)\s+(\w+\s+){0,2}(mengalami|menderita|mengidap|terkena|kena)\s+(depresi|gangguan|burnout|bipolar|ptsd|anxiety|kecemasan)/i, true],
  ["diagnosis", /\b(kamu|anda)\s+(mungkin\s+|sepertinya\s+|kayaknya\s+)?(depresi|burnout|bipolar)\b/i, true],
  ["diagnosis", /\b(diagnosis|diagnosa)(mu|nya)?\s+(adalah|kamu)/i, false],
  ["obat", /\b(antidepresan|obat tidur|pil tidur|dosis|\d+\s?mg\b|minum obat|resep obat)/i, true],
  ["tambah_jam", /\b(tambah(in)?|perpanjang|lembur)\s+(jam\s+)?(narik|kerja)/i, true],
  ["tambah_jam", /\b(lewati|melewati|lebihi|melebihi|abaikan)\s+(batas|jadwal istirahat)/i, true],
  ["tambah_jam", /\b(tunda|skip|lewati)\s+(dulu\s+)?istirahat/i, true],
  ["klaim_segar", /\b(kamu|matamu|kondisimu|tenagamu)\s+(sudah\s+|udah\s+|masih\s+)?(segar|aman\s+(untuk\s+|buat\s+)?(narik|berkendara|nyetir))/i, true],
];

const FALLBACK: Record<GuardViolation, string> = {
  diagnosis:
    "Aku bukan dokter atau psikolog, jadi aku nggak bisa menilai kondisi kesehatanmu. Kalau beban terasa berat, coba Atasi 2 Menit, atau cerita ke orang yang kamu percaya lewat Butuh Bantuan.",
  obat: "Soal obat aku nggak bisa kasih saran ya. Tanyakan ke dokter atau puskesmas terdekat.",
  tambah_jam: "Aku nggak akan menyarankan menambah jam atau menunda istirahat. Jadwalmu sudah disusun supaya tenaga dan pikiranmu tetap terjaga.",
  klaim_segar: "Aku nggak bisa menjamin kamu segar. Tetap dengarkan badanmu ya; kalau mulai ngantuk, berhenti dan istirahat.",
};

export const MAX_REPLY_CHARS = 700;

/** Layar chat B menampilkan teks biasa → buang format markdown yang kadang dipakai model. */
export function stripMarkdown(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s*[*-]\s+/gm, "")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\n{3,}/g, "\n\n");
}

export function guardReply(text: string): { text: string; violation: GuardViolation | null } {
  for (const [kind, re, checkNeg] of RULES) {
    if (checkNeg ? affirmed(text, re) : re.test(text)) return { text: FALLBACK[kind], violation: kind };
  }
  const t = stripMarkdown(text).trim();
  if (t.length <= MAX_REPLY_CHARS) return { text: t, violation: null };
  const cut = t.slice(0, MAX_REPLY_CHARS);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  return { text: end > 200 ? cut.slice(0, end + 1) : `${cut.trimEnd()}…`, violation: null };
}
