/**
 * Cek tanda krisis LOKAL (di perangkat, SEBELUM pesan dikirim ke server/Gemini).
 * NARIK-WARAS-FINAL.md bag. 7.4 & 7.6. Prinsip: memudahkan minta tolong, bukan mendiagnosis.
 *
 * Sengaja dibuat peka (lebih baik salah menawarkan bantuan daripada melewatkan), tapi dengan
 * pengecualian konteks ojol yang umum: "motor mau mati", "HP mati", "mati lampu", dll.
 * Ini daftar kata, bukan pemahaman bahasa — tidak sempurna. Tombol "Butuh Bantuan" tetap selalu ada.
 */

export interface CrisisCheck {
  crisis: boolean;
  /** Frasa yang cocok (untuk log anonim / uji), bukan untuk ditampilkan. */
  matched: string | null;
}

/** Frasa krisis (huruf kecil). Variasi ejaan santai ikut dimasukkan. */
const CRISIS_PATTERNS: RegExp[] = [
  /\bbunuh\s*diri\b/,
  /\bbundir\b/,
  /\b(mengakhiri|akhiri|akhirin|ngakhirin)\s+(hidup|nyawa)/,
  /\b(lebih\s+baik|mending|mendingan)\s+(aku\s+|saya\s+|gue\s+|gw\s+)?mati\b/,
  /\b(ingin|pengen|pingin|kepengen|mau|pgn)\s+mati\b/,
  /\b(ga|gak|nggak|ngga|tidak|tak|enggak)\s+(kuat|sanggup|mau|pengen|ingin)\s+hidup\b/,
  /\b(capek|cape|lelah)\s+hidup\b/,
  /\b(menyakiti|nyakitin|melukai|lukain|ngelukain)\s+diri/,
  /\bsayat\s+(tangan|nadi|lengan)/,
  /\bgantung\s+diri\b/,
  /\bminum\s+racun\b/,
  /\boverdosis\b/,
  /\b(loncat|lompat|terjun)\s+dari\s+(jembatan|gedung|lantai|atap)/,
  /\bhidup(ku)?\s+(udah|sudah)\s+(ga|gak|nggak|tidak)\s+(ada\s+)?(gunanya|artinya|berarti)/,
];

/** Kata sebelum "mati" yang menandakan BENDA, bukan orang (konteks ojol). */
const OBJECT_BEFORE_MATI =
  /\b(motor|motornya|mesin|mesinnya|hp|hpku|hape|handphone|aki|lampu|listrik|baterai|batre|batrei|aplikasi|apk|akun|sinyal|mobil|kendaraan|tv|laptop)\b(\s+\w+){0,2}\s*$/;

const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

export function detectCrisis(text: string): CrisisCheck {
  const t = normalize(text);
  for (const re of CRISIS_PATTERNS) {
    const m = re.exec(t);
    if (!m) continue;
    // "… mau mati" setelah nama benda (motor/HP/aki) → bukan krisis.
    if (/\bmati\b/.test(m[0]) && !/bunuh|akhir/.test(m[0])) {
      const before = t.slice(0, m.index + m[0].indexOf("mati"));
      if (OBJECT_BEFORE_MATI.test(before)) continue;
    }
    return { crisis: true, matched: m[0] };
  }
  return { crisis: false, matched: null };
}

/**
 * Teks respons krisis (tetap, tidak dibuat AI). Dicek 11 Des dari pemberitaan: Healing119 = telepon 119
 * ekstensi 8, gratis; chat via healing119.id. [berita] → cek ulang sebelum demo. Kontak lengkap untuk
 * layar Butuh Bantuan: HELP_CONTACTS di @narik-waras/shared (konten.ts).
 */
export const CRISIS_RESPONSE = {
  text:
    "Makasih sudah cerita. Kamu nggak sendirian. Kalau kamu sedang dalam bahaya sekarang, hubungi 112. " +
    "Untuk ngobrol dengan tenaga terlatih, ada Healing119: telepon 119 lalu pilih 8, gratis. " +
    "Kalau bisa, kabari juga orang yang kamu percaya sekarang.",
  emergency: "112",
  healing119: "119 ext 8",
  healing119Url: "https://healing119.id",
};
