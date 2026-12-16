/**
 * Basis pengetahuan aplikasi untuk Kawan Waras — DRAF dari A, disusun dari NARIK-WARAS-FINAL.md.
 * WAJIB ditinjau tim (terutama nomor bantuan & kebijakan privasi) sebelum rilis.
 * Pencarian sengaja sederhana (kata kunci): data ini kecil dan jawabannya harus persis isi tim.
 */

export interface FaqEntry {
  q: string;
  a: string;
  keywords: string[];
}

export const FAQ: FaqEntry[] = [
  {
    q: "Apa itu Narik Waras?",
    a: "Teman untuk ojol menjaga tenaga dan pikiran: Cek Waras pagi, Jadwal Waras (kapan narik, istirahat, pulang, tidur), Pulang Tenang, Lega untuk saat pikiran berat, dan aku, Kawan Waras. Narik Waras bukan alat medis dan tidak mendiagnosis.",
    keywords: ["apa itu", "aplikasi ini", "narik waras", "fungsi", "gunanya", "buat apa"],
  },
  {
    q: "Cek Waras itu apa?",
    a: "Cek pagi sebelum narik, sekitar 20 detik: konfirmasi jam tidur semalam (sudah ditebak dari jam Selesai kemarin), pilih tingkat kantuk, pilih suasana hati, dan opsional hal yang bikin kepikiran. Hasilnya indikator Tenaga & Pikiran plus jadwal hari ini. Tes Reaksi dan Cek Mata wajib 7 hari pertama, setelah itu hanya bila tidur pendek atau sangat ngantuk.",
    keywords: ["cek waras", "pagi", "cek pagi", "kantuk", "suasana hati"],
  },
  {
    q: "Tenaga dan Pikiran dihitung dari apa?",
    a: "Tenaga dari tingkat kantuk, lama tidur, serta Tes Reaksi dan Cek Mata dibandingkan kondisimu biasanya. Pikiran dari suasana hati pagi, hal yang bikin kepikiran, dan Prediksi Pikiran. Warnanya hijau/kuning/merah. Ini perkiraan untuk membantu, bukan hasil pemeriksaan medis.",
    keywords: ["tenaga", "pikiran", "indikator", "warna", "merah", "kuning", "hijau", "dihitung"],
  },
  {
    q: "Tes Reaksi itu buat apa?",
    a: "Tes 3 menit: ketuk layar secepatnya tiap titik muncul. Dibuat berdasarkan PVT-B, tes yang dipakai peneliti untuk mengukur kewaspadaan. Hasilnya dibandingkan dengan hasilmu sendiri di hari-hari biasa, jadi bukan lomba dengan orang lain.",
    keywords: ["tes reaksi", "titik", "ketuk", "pvt", "reaksi"],
  },
  {
    q: "Cek Mata menyimpan foto atau video?",
    a: "Tidak. Kamera dipakai selama Tes Reaksi untuk melihat tanda lelah (mata sayu, kedipan melambat, menguap, kepala terangguk). Semua diproses di HP-mu; tidak ada gambar yang disimpan atau dikirim. Hasil terbaiknya 'belum terlihat tanda lelah', bukan jaminan kamu segar. Kamera boleh ditolak, tes tetap jalan.",
    keywords: ["cek mata", "kamera", "foto", "video", "wajah", "mata", "rekam"],
  },
  {
    q: "Jadwal Waras dibuat dari apa?",
    a: "Dari perkiraan jam rawan ngantuk (model kewaspadaan dari riset tidur, disesuaikan dengan tidur dan kantukmu), jam yang kamu tandai biasanya sepi, dan kondisi pikiranmu. Aturannya: tidak melebihi batas jam harianmu, istirahat minimal 30 menit tiap 4 jam narik, tidur minimal 7 jam, dan tidak pernah menambah jam kerja. Tiap istirahat ada alasannya di tab Jadwal.",
    keywords: ["jadwal", "kenapa", "istirahat", "jam rawan", "disuruh", "pulang", "4 jam"],
  },
  {
    q: "Jam sepi itu apa dan bagaimana mengubahnya?",
    a: "Jam yang menurutmu biasanya sedikit order. Ditandai saat daftar dan bisa diubah di Profil atau lewat chat ini. Kalau catatan ordermu menunjukkan pola lain, aplikasi akan mengusulkan perubahan, tapi tidak mengubah tanpa persetujuanmu.",
    keywords: ["jam sepi", "sepi", "order", "ramai", "ubah jam"],
  },
  {
    q: "Prediksi Pikiran itu apa?",
    a: "Perkiraan apakah besok pikiranmu kemungkinan berat, dari pola jam narik, tidur, hari tanpa libur, dan suasana hatimu sendiri. Kalau tinggi, jadwal besok dibuat lebih ringan. Ini perkiraan, bukan diagnosis stres.",
    keywords: ["prediksi", "pikiran berat", "besok", "perkiraan"],
  },
  {
    q: "Cara mengubah batas jam harian atau jam berangkat?",
    a: "Buka Profil, lalu ubah batas jam (bawaan 8 jam) atau jam berangkat. Jadwal berikutnya akan menyesuaikan.",
    keywords: ["batas jam", "ubah batas", "jam berangkat", "profil", "pengaturan", "8 jam"],
  },
  {
    q: "Data apa yang disimpan? Apakah pendapatan dicatat?",
    a: "Yang disimpan: jam narik dan istirahat, tidur, kantuk, suasana hati, pemicu, hasil tes, dan jam sepi. Pendapatan, data penumpang, lokasi GPS, foto, dan suara tidak dicatat. Riwayat chat dengan aku hanya ada di HP-mu. Hapus akun = semua data terhapus.",
    keywords: ["data", "privasi", "simpan", "pendapatan", "uang", "gps", "lokasi", "hapus akun", "aman"],
  },
  {
    q: "Kawan Waras mengirim apa ke Google/Gemini?",
    a: "Pesanmu (nama, nomor, alamat, plat, dan jumlah uang disamarkan dulu) dan ringkasan data yang relevan, tanpa identitasmu. Riwayat chat tidak disimpan di server.",
    keywords: ["gemini", "google", "ai", "kirim", "chat", "kawan waras"],
  },
  {
    q: "Notifikasi apa saja yang dikirim?",
    a: "Hanya pemberitahuan singkat tanpa pertanyaan: pengingat Cek Waras sebelum berangkat, 30 menit sebelum 4 jam narik, saat 4 jam narik, 30 menit sebelum batas harian, dan jam tidur. Setelah Pulang Tenang tidak ada notifikasi sampai jam tidur. Semua bisa diatur di Profil.",
    keywords: ["notifikasi", "pengingat", "bunyi", "push", "berisik"],
  },
  {
    q: "Pulang Tenang dan Kabari Rumah itu apa?",
    a: "Setelah menekan Selesai: rekap hari ini (tanpa uang), napas pelan 30 detik, dan tombol Kabari Rumah untuk membuka WhatsApp dengan pesan siap kirim ke kontak pilihanmu. Nomornya disimpan di HP-mu saja.",
    keywords: ["pulang tenang", "kabari rumah", "selesai", "whatsapp", "keluarga"],
  },
  {
    q: "Lega dan Butuh Bantuan itu apa?",
    a: "Lega berisi Butuh Bantuan (kontak bantuan, selalu terlihat), Atasi 2 Menit (langkah kecil sesuai yang bikin kepikiran), Jeda Napas, dan Cek pikiran 1 menit (opsional). Aku bukan psikolog; kalau beban terasa berat, cerita ke orang yang kamu percaya atau hubungi layanan di Butuh Bantuan.",
    keywords: ["lega", "butuh bantuan", "atasi 2 menit", "jeda napas", "curhat", "psikolog", "bantuan", "phq"],
  },
  {
    q: "Lupa menekan Mulai, Jeda, atau Selesai?",
    a: "Tidak apa-apa. Aplikasi akan menanyakan saat kamu buka lagi atau di Cek Waras besok, atau ceritakan saja ke aku, misalnya 'tadi istirahat 12.00–12.45'. Aku tampilkan kartu konfirmasi dulu sebelum disimpan.",
    keywords: ["lupa", "mulai", "jeda", "selesai", "koreksi", "salah catat"],
  },
];

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();

/** Maksimal `limit` entri dengan kecocokan kata kunci terbanyak. */
export function searchFaq(query: string, limit = 2): FaqEntry[] {
  const q = ` ${norm(query)} `;
  return FAQ.map((e) => ({ e, score: e.keywords.reduce((s, k) => s + (q.includes(` ${norm(k)}`) ? k.length : 0), 0) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.e);
}
