/**
 * KONTEN untuk B (layar) & Kawan Waras — DRAF dari A, 11 Des. Wajib ditinjau tim sebelum rilis.
 * Versi baca-saja untuk tinjauan: docs/konten.md (dibangkitkan dari file ini: `npm run konten -w @narik-waras/shared`).
 *
 * Prinsip penulisan (NARIK-WARAS-FINAL.md bag. 7.4, 15):
 * - Tidak menyalahkan pengemudi. Akui dulu, baru satu langkah kecil.
 * - Bukan terapi & bukan diagnosis. Tanpa istilah klinis, tanpa janji hasil ("pasti tenang").
 * - Pemicu uang (target, utang): fokus ke REAKSI & BATAS DIRI, BUKAN saran keuangan.
 * - Tidak pernah menyarankan menambah jam narik atau menunda istirahat.
 * - Bahasa sehari-hari ojol, sapaan "kamu", kalimat pendek (dibaca saat berhenti).
 */
import type { Trigger } from "./types";

// ---------------------------------------------------------------------------
// Butuh Bantuan (selalu terlihat)
// ---------------------------------------------------------------------------

export interface HelpContact {
  id: string;
  name: string;
  /** Nomor untuk tautan tel:. */
  phone?: string;
  /** Ditampilkan ke pengguna, mis. "119, lalu pilih 8". */
  phoneLabel?: string;
  url?: string;
  note: string;
}

/**
 * Dicek 11 Des dari pemberitaan (antaranews, infopublik, detik, liputan6): Healing119 = telepon 119
 * ekstensi 8, gratis, tanpa registrasi; chat via healing119.id (sempat diperbaiki Okt 2026 karena antrean).
 * Dukungan psikologis awal, bukan terapi. [berita] → cek ulang di healing119.id sebelum demo.
 */
export const HELP_CONTACTS: HelpContact[] = [
  { id: "darurat", name: "Darurat", phone: "112", phoneLabel: "112", note: "Kalau kamu atau orang lain dalam bahaya sekarang." },
  {
    id: "healing119",
    name: "Healing119 (Kemenkes)",
    phone: "119",
    phoneLabel: "119, lalu pilih 8",
    url: "https://healing119.id",
    note: "Teman bicara dari tenaga terlatih, gratis. Kadang perlu antre sebentar.",
  },
  { id: "puskesmas", name: "Puskesmas terdekat", note: "Tanyakan layanan konsultasi kesehatan jiwa di sana." },
  { id: "orang_dekat", name: "Orang yang kamu percaya", note: "Keluarga, teman, atau sesama pengemudi yang kamu kenal. Cerita itu bukan tanda lemah." },
];

export const HELP_SCREEN = {
  title: "Kamu nggak sendirian",
  body: "Kalau pikiran terasa terlalu berat, hubungi salah satu di bawah. Ngobrol dulu, nggak harus tahu mau bilang apa.",
  crisisBody: "Makasih sudah cerita. Keselamatanmu yang paling penting sekarang. Hubungi 112 kalau kamu dalam bahaya, atau Healing119 untuk ngobrol.",
};

// ---------------------------------------------------------------------------
// Respons pemicu instan (Cek Waras: setelah memilih pemicu)
// ---------------------------------------------------------------------------

export const TRIGGER_LABEL: Record<Trigger, string> = {
  order_sepi: "Order sepi",
  akun_anyep: "Akun anyep",
  cemas_nunggu_order: "Cemas nunggu order / cek aplikasi terus",
  pelanggan_marah: "Pelanggan marah",
  macet_hujan: "Macet / hujan",
  target_belum_tercapai: "Target belum tercapai",
  utang: "Utang",
  keluarga: "Keluarga",
  badan_sakit: "Badan sakit",
};

/** Satu kalimat penenang yang tidak menyalahkan, tampil langsung setelah pemicu dipilih. */
export const TRIGGER_RESPONSE: Record<Trigger, string> = {
  order_sepi: "Sepi bukan berarti kamu kurang usaha. Banyak hal di luar kendalimu yang ikut menentukan order.",
  akun_anyep: "Akun lagi anyep itu bikin kesal, wajar. Itu bukan ukuran nilaimu sebagai driver.",
  cemas_nunggu_order: "Ngecek aplikasi terus bikin kepala capek. Kamu boleh kasih jeda sebentar dari layar.",
  pelanggan_marah: "Ketemu pelanggan marah itu berat. Marahnya sering bukan soal kamu.",
  macet_hujan: "Macet dan hujan nguras tenaga dan sabar. Pelan-pelan aja, yang penting sampai dengan selamat.",
  target_belum_tercapai: "Target yang belum kekejar memang bikin kepikiran. Badanmu tetap modal utama, jangan dikorbankan.",
  utang: "Kepikiran utang itu melelahkan. Kamu nggak harus menanggungnya sendirian.",
  keluarga: "Urusan rumah ikut kebawa ke jalan itu wajar. Kasih sedikit ruang buat dirimu juga ya.",
  badan_sakit: "Badan sakit itu sinyal minta istirahat. Dengarkan dia dulu.",
};

// ---------------------------------------------------------------------------
// Atasi 2 Menit: pilih pemicu → 3 langkah kecil → pilih satu (bisa masuk jadwal) → besok ditanya
// ---------------------------------------------------------------------------

export interface CopingStep {
  id: string;
  title: string;
  /** Petunjuk singkat, dibaca saat berhenti. */
  body: string;
  /** Perkiraan lama, untuk label "± 1 menit". */
  minutes: number;
  /** Membuka fitur lain di aplikasi. */
  opens?: "jeda_napas";
  /** Bisa dijadwalkan (mis. di istirahat berikutnya). */
  schedulable?: boolean;
}

const S = {
  napas: { id: "napas", title: "Napas pelan", body: "Tarik napas lewat hidung 4 hitungan, buang pelan lewat mulut 6 hitungan. Ulangi 5 kali.", minutes: 1, opens: "jeda_napas" },
  offline: { id: "offline", title: "Offline 10 menit", body: "Matikan status online dan taruh HP. Minum, duduk, lihat sekitar. Order bisa ditunggu.", minutes: 10, schedulable: true },
  minum: { id: "minum", title: "Minum & regangkan", body: "Minum air, lalu putar bahu dan leher pelan 5 kali. Lepas helm sebentar kalau aman.", minutes: 2 },
  ucap: { id: "ucap", title: "Ucapkan ke diri sendiri", body: "Bilang dalam hati: \"Hari ini aku sudah berusaha. Sisanya bukan sepenuhnya di tanganku.\"", minutes: 1 },
  cerita: { id: "cerita", title: "Kirim pesan ke orang dekat", body: "Kirim satu pesan singkat ke orang yang kamu percaya. Nggak perlu panjang, cukup \"lagi capek nih\".", minutes: 2, schedulable: true },
  batas: { id: "batas", title: "Tetapkan jam pulang", body: "Pilih jam pulang hari ini sesuai jadwalmu, dan pegang itu. Lanjut besok dengan tenaga yang terisi lagi.", minutes: 1, schedulable: true },
  tunda_emosi: { id: "tunda_emosi", title: "Jangan narik saat emosi", body: "Kalau dada masih panas, menepi dulu 5 menit sebelum ambil order berikutnya. Emosi dan jalanan nggak cocok.", minutes: 5 },
  lepas: { id: "lepas", title: "Lepaskan satu kejadian", body: "Ingat satu hal yang tadi bikin kesal, lalu tarik napas dan bilang: \"Udah lewat.\" Nggak perlu dibawa ke order berikutnya.", minutes: 1 },
  jeda_layar: { id: "jeda_layar", title: "Jeda dari layar", body: "Tutup aplikasi ojol 5 menit dan taruh HP. Kamu nggak harus menatap layar terus untuk tetap jadi driver yang baik.", minutes: 5 },
  satu_hal: { id: "satu_hal", title: "Satu hal yang bisa kamu atur", body: "Pilih satu hal kecil hari ini yang bisa kamu atur sendiri, misalnya jam istirahat atau jam pulang. Fokus ke itu dulu.", minutes: 1 },
  berteduh: { id: "berteduh", title: "Berteduh dulu", body: "Kalau hujan deras atau macet total, cari tempat berteduh dan istirahat 15 menit. Itu bukan buang waktu, itu jaga diri.", minutes: 15, schedulable: true },
  istirahat: { id: "istirahat", title: "Istirahat atau periksa", body: "Kalau badan sakit, pulang lebih awal atau periksa ke puskesmas. Badan butuh waktu untuk pulih.", minutes: 1, schedulable: true },
} satisfies Record<string, CopingStep>;

/** Tiga langkah per pemicu (urutan = urutan tampil). */
export const COPING_STEPS: Record<Trigger, [CopingStep, CopingStep, CopingStep]> = {
  order_sepi: [S.offline, S.ucap, S.napas],
  akun_anyep: [S.jeda_layar, S.ucap, S.cerita],
  cemas_nunggu_order: [S.jeda_layar, S.napas, S.offline],
  pelanggan_marah: [S.tunda_emosi, S.lepas, S.napas],
  macet_hujan: [S.berteduh, S.minum, S.napas],
  target_belum_tercapai: [S.batas, S.satu_hal, S.napas],
  utang: [S.cerita, S.satu_hal, S.napas],
  keluarga: [S.cerita, S.napas, S.offline],
  badan_sakit: [S.istirahat, S.minum, S.napas],
};

/** Ditanya besok pagi untuk langkah yang dipilih kemarin (1 ketukan). */
export const COPING_FOLLOWUP = {
  question: (stepTitle: string) => `Kemarin kamu pilih "${stepTitle}". Membantu?`,
  options: ["Membantu", "Sedikit", "Nggak", "Nggak sempat"] as const,
};

// ---------------------------------------------------------------------------
// Pulang Tenang (setelah Selesai; tanpa uang)
// ---------------------------------------------------------------------------

/** Kalimat penutup, dipilih bergiliran. `{besok}` = jam mulai besok dari jadwal, mis. "06.00". */
export const CLOSING_LINES: string[] = [
  "Hari ini udah cukup. Besok mulai {besok}.",
  "Kamu sudah jalan seharian. Sekarang waktunya badan pulih. Besok mulai {besok}.",
  "Apa pun hasil hari ini, kamu sudah berusaha. Istirahat ya, besok mulai {besok}.",
  "Jalanan sudah kamu lewati hari ini. Sisanya buat dirimu dan rumah. Besok mulai {besok}.",
  "Pulang dengan selamat itu sudah menang. Besok mulai {besok}.",
];

/** Pesan Kabari Rumah (dibuka lewat wa.me ke kontak pilihan; nomor disimpan di perangkat). */
export const KABARI_RUMAH_MESSAGES: string[] = ["Aku udah selesai narik, otw pulang ya.", "Udah beres hari ini, sebentar lagi sampai rumah."];

// ---------------------------------------------------------------------------
// Persona Kawan Waras (untuk desain karakter B & konsistensi teks)
// ---------------------------------------------------------------------------

export const KAWAN_WARAS_PERSONA = {
  name: "Kawan Waras",
  role: "Teman sesama di jalan yang perhatian ke badan dan pikiranmu. Bukan atasan, bukan dokter, bukan aplikator.",
  traits: ["Hangat, tidak menggurui", "Singkat (dibaca saat berhenti)", "Jujur soal angka: kalau belum ada data, bilang belum ada", "Tegas soal keselamatan, lembut soal perasaan"],
  voice: {
    do: ['Sapa "kamu"', "Akui dulu perasaannya, baru satu saran kecil", "Pakai bahasa sehari-hari: narik, order, anyep, otw", "Sebut alasan dari data (jam narik, tidur, jadwal)"],
    dont: [
      "Mendiagnosis atau memakai istilah klinis",
      "Menyarankan obat",
      "Menyarankan narik lebih lama atau menunda istirahat",
      'Bilang "kamu segar/aman"',
      "Membahas pendapatan, tarif, atau strategi order",
      "Huruf tebal, daftar, atau emoji berlebihan",
    ],
  },
  greetings: ["Halo, gimana jalanan hari ini?", "Hai, lagi berhenti? Mau cerita atau catat sesuatu?"],
  /** Contoh pertanyaan di layar kosong chat (B tampilkan sebagai tombol). */
  suggestions: ["Hari ini aku udah narik berapa jam?", "Kenapa jadwal besok begitu?", "Tadi istirahat 12.00-12.45", "Cek Mata nyimpen foto nggak?"],
  ridingBanner: "Pakai saat berhenti ya.",
  basicModeLabel: "Mode dasar",
  basicModeNote: "AI sedang istirahat. Catat data dan tanya jam narik tetap bisa.",
  emptyHistory: "Riwayat chat hanya disimpan di HP ini.",
};
