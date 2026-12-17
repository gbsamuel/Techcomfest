# NARIK WARAS — Dokumen Final Proyek

**TECHCOMFEST 2027 · Web Application · Sub-Tema 3: Smart Lifestyle & Digital Wellbeing (SDG 3)**
Versi final · 6 Desember 2026 · **Sumber kebenaran tunggal.** Dokumen lain (`NARIK-WARAS-PROJECT.md`, `narik-waras-lengkap.md`, `bedah-narik-waras.md`) adalah catatan kerja lama; jika berbeda, **dokumen ini yang berlaku**.

> Untuk AI yang membaca: baca bagian 0, 15, dan 16 sebelum mengerjakan apa pun.

---

## Daftar isi
0. Ringkasan satu halaman
1. Konteks lomba
2. Latar belakang & data
3. Sasaran & persona
4. Solusi, judul, dan kesesuaian dengan Sub-Tema 3
5. Fitur final
6. Alur pengguna
7. Cara kerja tiap fitur (detail)
8. Peringatan Waras (notifikasi)
9. Data, privasi & kepatuhan hukum
10. Arsitektur teknis
11. Pembagian tugas & jadwal
12. Rencana validasi lapangan
13. Cerita ke juri & video
14. Pesaing & pertanyaan juri
15. Klaim yang boleh & tidak boleh
16. Instruksi untuk AI
17. Yang sengaja dibuang
18. Yang masih harus dicek
19. Glosarium
20. Sumber

---

## 0. Ringkasan satu halaman

| | |
|---|---|
| **Nama** | Narik Waras ("waras" = sehat badan dan pikiran) |
| **Judul karya (usulan, tunggu konfirmasi tim)** | *Narik Waras: Platform AI Pemeriksa Lelah dan Stres serta Penyusun Jadwal Narik Seimbang bagi Pengemudi Ojek Online* |
| **Tagline** | **"Know When to Stop."** |
| **Kalimat inti** | "Aplikasi mengatur kapan order datang. Narik Waras membantu pengemudi mengatur kapan dirinya berhenti." |
| **Pengguna utama** | Pengemudi ojek online (motor), termasuk yang mengantar makanan/barang di aplikasi yang sama |
| **Pengguna kedua** | Pengurus komunitas/paguyuban ojol (hanya melihat data gabungan anonim) |
| **Masalah** | Separuh pengemudi bekerja 9–12 jam/hari, 55,5% tanpa libur, 50,3% pernah kecelakaan kerja; penelitian lokal menemukan mayoritas mengalami stres kerja sedang. Belum ada alat yang membantu pengemudi menjaga batas kerja, lelah, dan stresnya sendiri lintas aplikasi |
| **Fitur utama** | **Jadwal Waras**: AI menyusun kapan narik, istirahat, pulang, dan tidur berdasarkan **lelah** (Cek Waras: Tes Reaksi + Cek Mata kamera real-time), **stres** (ketukan harian + Radar Stres), dan **jam ramai pribadi** |
| **Prinsip** | Diam saat berkendara · notifikasi hanya memberi tahu · tidak pernah menyarankan menambah jam kerja · tanpa tangkapan layar & tanpa data penumpang · tidak mendiagnosis |
| **Teknologi** | Next.js PWA + Supabase + MediaPipe (di perangkat) + Gemini API (paket gratis) + Web Speech API + Web Push — semua gratis |

---

## 1. Konteks lomba
- **Sub-Tema 3 — Smart Lifestyle & Digital Wellbeing: "Web Solutions for Enhancing Productivity and Everyday Quality of Life."** Fokus: keseimbangan hidup digital; membantu pengguna mengelola stres, efisiensi kerja, dan kesehatan mental di tengah pesatnya adopsi teknologi. SDG 3.
- **Penilaian penyisihan**: Fungsionalitas & Kinerja **30%** · Kesesuaian Tema & Solusi 25% · UI/UX 25% · Video 20%.
- **Larangan**: template; unsur SARA, pornografi, promosi; melanggar hukum Indonesia. Website builder dilarang; aset (ikon, logo, font) disiapkan sendiri.
- **Wajib dikumpulkan**: link web yang di-hosting publik, repo GitHub (monorepo), video demo di Google Drive (akses viewer).
- **Tenggat**: **18 Desember 2026, 23.59 WIB**. Final luring 27 Januari 2027 (Polines Semarang); tim harus bisa menjelaskan kode.
- Catatan tim: menurut komentar panitia di Instagram, juri tahun ini lebih kompeten. Web app dengan **database & login sungguhan** dianggap standar minimum.

---

## 2. Latar belakang & data

### 2.1 Paragraf latar belakang (versi jujur, boleh dipakai)
> Diperkirakan 3–7 juta orang terdaftar sebagai mitra pengemudi ojek online; angkanya berbeda antar-sumber dan yang aktif lebih sedikit. Survei IDEAS terhadap 1.018 pengemudi (Desember 2025) menemukan **separuh pengemudi (51%) bekerja 9–12 jam sehari** dan **55,5% bekerja tujuh hari tanpa libur**; Litbang Kompas (2026) mencatat 32,2% bekerja lebih dari 12 jam. Pendapatan kotor harian turun dari sekitar Rp168 ribu (2023) menjadi Rp126 ribu (2025). Risikonya besar: **50,3% pengemudi pernah mengalami kecelakaan kerja**, dan KNKT menyebut kelelahan sebagai kontributor faktor manusia terbesar dalam kecelakaan lalu lintas secara umum. Penelitian di Jabodetabek, Medan, dan Yogyakarta menemukan mayoritas pengemudi ojol mengalami **stres kerja sedang**, dan di Jabodetabek 14,8% mengalami stres berat.
>
> Penyebab jam kerja panjang memang banyak — tarif, jumlah pengemudi yang terus bertambah, sulitnya pekerjaan formal — tetapi ada bagian yang bisa dikendalikan pengemudi sendiri: **hubungannya dengan aplikasi kerja**. Algoritma menentukan kapan order datang, dan ketidakpastian itu menambah tekanan psikologis. Perpres 27/2026 tentang Perlindungan Pekerja Transportasi Online, menurut pemberitaan, tidak mengatur jam kerja dan istirahat; fitur istirahat dari platform hanya bekerja di dalam satu aplikasi. Belum ada alat yang membantu pengemudi melihat seluruh harinya, mengenali lelah dan stresnya, lalu memutuskan: **kapan sebaiknya berhenti hari ini?**

### 2.2 Tabel data
Tanda: [resmi] dokumen pemerintah · [berita] media mengutip survei · [pihak-3] jurnal/skripsi · [asumsi] · [gap]

| Klaim | Data | Sumber | Kekuatan |
|---|---|---|---|
| Jam kerja 9–12 jam | 51% | IDEAS, 1.018 pengemudi, Des 2025 [berita] | A |
| Tanpa libur | 55,5% | IDEAS [berita] | A |
| >12 jam/hari | 32,2% | Litbang Kompas, Jan–Feb 2026 [berita] | A |
| Pernah kecelakaan kerja | 50,3% | IDEAS [berita] | A |
| Pendapatan kotor harian turun | Rp168 rb → ±Rp126 rb | IDEAS [berita] | A |
| Punya utang | 91% | IDEAS Agt 2026 [berita] | A |
| Perpres 27/2026 tanpa batas jam kerja | — | RRI, Bisnis, DPR [berita]; naskah resmi belum dicek | A–B |
| Stres kerja ojol (lokal) | Jabodetabek 42,1% stres kerja (14,8% berat) · Medan 51,4% sedang · Yogyakarta 62,5% sedang | Skripsi/jurnal lokal [pihak-3; cek teks lengkap] | B–C |
| Algoritma ↔ tekanan psikologis | — | Studi Medan [pihak-3] | B |
| Stres ↔ kecelakaan (Tembalang, Semarang) | — | Studi lokal [pihak-3] | B |
| Kelelahan kontributor faktor manusia terbesar | — | KNKT, umum [berita] | B |
| Garda minta fitur atur jam operasional | — | Bisnis, Apr 2026 [berita] | B |
| Prevalensi stres ojol nasional | — | Tidak ada | gap |
| "32% kecelakaan melibatkan ojol" | — | Sumber primer tidak ditemukan | **jangan dipakai** |

### 2.3 Acuan resmi & ilmiah yang dipakai di desain
| Angka/alat | Sumber | Dipakai untuk |
|---|---|---|
| **4 jam → istirahat ≥30 menit** | UU 22/2009 LLAJ **Pasal 90 ayat (3)** [resmi] | Peringatan 3,5 & 4 jam, batas jadwal |
| **8 jam kerja/hari** (maks 12 jam termasuk istirahat 1 jam dalam hal tertentu) | UU LLAJ **Pasal 90 ayat (1)/(2) & (4)** [resmi] | Batas harian bawaan (bisa diubah) |
| *Catatan*: Pasal 90 mengatur pengemudi perusahaan angkutan umum; ojol berstatus mitra → **acuan pembanding, bukan kewajiban hukum** | | |
| **Tidur ≥7 jam** | Konsensus AASM & Sleep Research Society 2015 [pihak-3] | Jadwal tidur |
| Konsentrasi penuh saat mengemudi | UU LLAJ Pasal 106 ayat (1) & Pasal 283 [resmi; cek teks] | Aturan notifikasi tanpa pertanyaan/tombol |
| KSS (skala kantuk 1–9) | Åkerstedt & Gillberg [pihak-3] | Cek Waras |
| PVT-B (tes reaksi 3 menit, lapse ≥355 ms) | Basner dkk. 2011; versi smartphone Grant dkk. 2017 [pihak-3] | Tes Reaksi |
| PERCLOS | Review 2023; laporan US DOT [pihak-3] | Cek Mata |
| Three-Process Model of Alertness | Åkerstedt & Folkard [pihak-3] | Model zona rawan kantuk |
| PSS-4 | Cohen, Perceived Stress Scale [pihak-3] | Stres mingguan |
| PHQ-4 | Kroenke dkk.; bebas dipakai menurut pemilik hak PHQ [pihak-3] | Skrining bulanan |
| Problem-solving therapy; latihan napas | Meta-analisis [pihak-3] | Atasi 2 Menit; Jeda Napas |

---

## 3. Sasaran & persona
- **Pak Budi** (ilustrasi): 38 tahun, Tembalang, Semarang; narik Gojek & Grab; HP Android kelas bawah; berangkat subuh, pulang larut, jarang libur; sering mengantuk di lampu merah; cemas saat order sepi.
- **Mas Joko** (ilustrasi): pengurus paguyuban 150 anggota; ingin tahu kondisi jam kerja & lelah anggota tanpa melihat data pribadi.
- **Ruang lingkup**: ojol motor. Kurir paket, taksi online, host live → slide pengembangan.

---

## 4. Solusi, judul, dan kesesuaian dengan Sub-Tema 3

### 4.1 Kalimat untuk juri
"AI yang membaca **lelah dan stres** pengemudi, lalu menyusun kapan narik, istirahat, dan pulang."

### 4.2 Bukan Sub-Tema 2 (ekonomi)
| Bukan urusan kami | Urusan kami |
|---|---|
| Menaikkan tarif/pendapatan, menambah order | Hubungan pengemudi dengan aplikasi kerjanya |
| Akses pasar | Jam kerja tanpa batas, kantuk, stres |
| — | Tidur, hari libur, pulang selamat |

### 4.3 Pemenuhan fokus
| Fokus | Lewat fitur |
|---|---|
| Keseimbangan hidup digital | Aplikasi diam saat berkendara; notifikasi hanya memberi tahu; batas kerja harian |
| Mengelola stres | Ketukan suasana hati, pemicu stres, Radar Stres, Atasi 2 Menit, Jeda Napas, jadwal lebih ringan saat stres |
| Efisiensi kerja | Jam ramai pribadi (pakai jam sepi untuk istirahat), rekap kerja |
| Kesehatan mental | PSS-4 mingguan, PHQ-4 bulanan, grafik "Perjalanan Warasmu", rujukan, protokol krisis |
| Smart lifestyle & quality of life | Jadwal Waras (narik, istirahat, pulang, tidur) |
| SDG 3 | 3.4 (kesehatan mental) + 3.6 (kecelakaan lalu lintas) |

---

## 5. Fitur final

| Menu | Fitur | Fokus |
|---|---|---|
| **Beranda** | Status hari ini (Indeks Waras = lelah + stres), **jam rawan hari ini**, satu tombol utama yang berganti: Cek Waras → Mulai Narik → Selesai | Smart lifestyle |
| **Cek Waras** (pagi) | Ketukan kantuk (KSS) + **ketukan suasana hati** + jam tidur (perkiraan otomatis, konfirmasi 1 ketukan) + **Tes Reaksi 3 menit** + **Cek Mata** kamera real-time → **Indeks Waras** hijau/kuning/merah | Kesehatan fisik & mental, keselamatan |
| **Narik** | Timer Mulai/Jeda/Selesai (diam saat berkendara) · jumlah order per blok (−/+) · **Tutup Hari**: konfirmasi jam, pendapatan opsional (ketik/rentang/suara), berat/ringan + pemicu stres, **Garis Waktu Ramai** per jam · **Rekap Hari Ini** | Digital wellbeing, efisiensi, stres |
| **Jadwal** ⭐ | **Besok**: rencana narik/istirahat/pulang/tidur · **Minggu**: ringkasan pekan, peta aktivitas, jam ramai pribadi, wawasan tubuh–pikiran, grafik "Perjalanan Warasmu", Jadwal Minggu Depan (bisa digeser) | Smart lifestyle, produktivitas, quality of life |
| **Lega** | **Radar Stres**, **PSS-4 mingguan**, **Atasi 2 Menit**, **Jeda Napas**, Bantuan, **PHQ-4 bulanan**, protokol krisis | Stres, kesehatan mental |
| **Profil** | Aplikasi yang dipakai, BBM, batas jam kerja harian, pengaturan notifikasi, privasi, hapus akun, gabung komunitas | — |
| **Komunitas** (pengurus) | Data gabungan anonim (tampil hanya jika ≥10 anggota): rata-rata jam kerja, % tanpa libur, tren kantuk | Pendukung (multi-peran) |
| **Peringatan Waras** | Notifikasi & peringatan di aplikasi (lihat bagian 8) | Keselamatan, digital wellbeing |

**Setelah MVP**: Cek Detak (detak jantung via jari + flash), Peta Ramai Komunitas, Istirahat Waras (kamera memandu peregangan), ringkasan suara bahasa Jawa, laporan PDF advokasi, integrasi jam pintar.

---

## 6. Alur pengguna

### 6.1 Hari pertama (±3 menit)
Daftar (Google/email) → pilih aplikasi ojol yang dipakai → BBM & batas jam kerja harian (bawaan 8 jam) → jam berangkat biasa (untuk pengingat pagi) → cek awal (jam kerja minggu lalu, hari libur, PHQ-4, PSS-4 awal) → persetujuan data (kesehatan, kamera, notifikasi, komunitas — dicentang terpisah). 7 hari pertama membentuk **garis dasar pribadi**.

### 6.2 Satu hari (contoh)
| Jam | Yang terjadi |
|---|---|
| 05.30 | 🔔 "Cek Waras dulu sebelum narik" |
| 05.45 | **Cek Waras** (±3,5 menit) → Indeks Waras hijau → Beranda menampilkan jam rawan & rencana hari ini |
| 06.00 | **Mulai Narik** → aplikasi diam |
| 09.30 | 🔔 "30 menit lagi waktunya istirahat. Mulai cari tempat berhenti." |
| 10.00 | 🔔 "Sudah 4 jam narik tanpa jeda. Waktunya istirahat minimal 30 menit." |
| 10.15 | Berhenti, buka aplikasi → "Tadi sempat istirahat berapa menit?" + skala kantuk → **Jeda** → isi jumlah order blok pagi |
| 10.45 | Lanjut narik |
| 13.00–14.30 | Istirahat di jam rawan kantuk sesuai jadwal |
| 16.00 | 🔔 "Batas narikmu hari ini tinggal 30 menit." |
| 16.30 | **Selesai** → **Tutup Hari** (±15 detik) → Rekap Hari Ini → Rencana Narik Besok |
| 21.00 | 🔔 "Waktunya istirahat malam, besok mulai jam 06.00" |
| Minggu malam | **PSS-4** + tab Minggu + Jadwal Minggu Depan |
| Sebulan sekali | **PHQ-4** |
*(Jam ilustrasi.)*

---

## 7. Cara kerja tiap fitur (detail)

### 7.1 Cek Waras & Indeks Waras
| Sinyal | Cara | Catatan |
|---|---|---|
| **Kantuk (KSS)** | Pilih wajah 1–9 | ≥7 jangan berkendara · 6 istirahat singkat |
| **Suasana hati** | "Gimana perasaanmu pagi ini?" 1 tenang · 2 cukup tenang · 3 biasa · 4 agak tertekan · 5 sangat tertekan | Laporan diri; boleh dilewati |
| **Tidur** | Diperkirakan dari jam Selesai Narik semalam → jam membuka Cek Waras; "Semalam tidur sekitar 22.30–05.30 (7 jam), benar?" [Benar]/[Ubah]; cadangan: geser "tidur berapa jam" | Web tidak bisa membaca data tidur jam pintar |
| **Tes Reaksi (PVT-B)** | 3 menit; titik muncul acak; ketuk secepatnya; catat median waktu reaksi & lapse (≥355 ms) | `performance.now()`; garis dasar **per jenis perangkat** (sentuh/mouse/keyboard) |
| **Cek Mata** | Kamera depan selama Tes Reaksi; **MediaPipe Face Landmarker** di web worker → PERCLOS (persen waktu mata tertutup >80%), kedipan panjang | Diproses di HP; **tidak ada gambar disimpan/dikirim**; kamera ditolak → tes tetap jalan |

**Indeks Waras** (aturan awal, disetel dari data uji): semua sinyal dibandingkan garis dasar pribadi.
- **Merah**: KSS ≥7, atau Tes Reaksi dan Cek Mata sama-sama jauh lebih buruk dari garis dasar.
- **Kuning**: KSS 6, tidur <6 jam, suasana hati 4–5, atau salah satu sinyal objektif jauh lebih buruk.
- **Hijau**: selain itu. Sebelum garis dasar terbentuk: pakai KSS, tidur, suasana hati.

### 7.2 Narik & Tutup Hari (tanpa tangkapan layar)
| Data | Cara | Usaha |
|---|---|---|
| Jam kerja | Mulai/Jeda/Selesai; saat Selesai: "Tadi mulai 06.00, selesai 16.30, benar?"; lupa Mulai → ditanya jamnya; lupa Selesai → ditanya di Cek Waras besok | 1–2 ketukan |
| Jumlah order per blok | Saat Jeda/Selesai: tombol −/+ | 1–3 ketukan |
| **Garis Waktu Ramai** | Saat Tutup Hari: garis waktu per jam kerja hari itu; ketuk jam yang terasa ramai | ±5 detik |
| Pendapatan (opsional) | Ketik angka, pilih rentang (<100rb · 100–150rb · 150–200rb · >200rb), atau bicara ("150 ribu, 18 order") | 1 ketukan / 5 detik |
| Beban mental | "Hari ini terasa berat atau ringan?" + pemicu (order sepi, akun anyep, pelanggan marah, macet/hujan, target belum tercapai, utang, keluarga, badan sakit) | 2–3 ketukan |

- Suara → teks dengan **Web Speech API** di browser; angka diambil dengan aturan sederhana; Gemini hanya cadangan; **transkrip dibuang**.
- **Label Ramai/Biasa/Sepi** dihitung sistem dengan **kuartil pribadi**: order per jam tiap blok diurutkan; 25% teratas = Ramai, 25% terbawah = Sepi, sisanya Biasa; dicek silang dengan Garis Waktu Ramai. Minggu pertama: pakai pilihan pengemudi.
- Pendapatan per jam hanya **perkiraan** (pendapatan harian ÷ jam kerja). Tidak ada data per order.
- Semua boleh dilewati; bisa disusulkan besok pagi.

### 7.3 Jadwal Waras (fitur utama)
| Lapisan | Isi |
|---|---|
| 1. Model kewaspadaan | Three-Process Model (parameter **diambil dari paper Åkerstedt dkk. 2004**, jangan dikarang) dari jam bangun, tidur, jam kerja → **zona rawan kantuk**; dikalibrasi tiap pagi dengan Indeks Waras |
| 2. Jam ramai pribadi | Dari kuartil order per blok + Garis Waktu Ramai |
| 3. Penyesuaian stres | Risiko Radar Stres tinggi / suasana hati 4–5 → jadwal lebih ringan (istirahat lebih banyak, pulang lebih awal) |
| 4. Penyusun jadwal | Slot 30 menit dengan **batas keras**: ≤ batas harian (bawaan 8 jam) · istirahat ≥30 menit tiap ≤4 jam · tidur ≥7 jam sebelum mulai besok · tidak narik di zona rawan · usulan ≥1 hari libur/minggu · **tidak pernah menambah jam** |
| 5. Penjelasan | LLM (Gemini) menulis kartu singkat: "Narik 06.00–10.00 dan 15.00–17.00. Istirahat 13.00–14.30 — jam rawan ngantukmu dan biasanya sepi. Tidur jam 21.30." |

Tab **Minggu**: ringkasan pekan (jam kerja vs batas, hari libur, rata-rata tidur, jumlah pagi hijau/kuning/merah), peta aktivitas (hari × jam: narik/istirahat/tidur/libur + ramai + arsiran zona rawan), wawasan tubuh–pikiran ("di hari tidurmu <6 jam, stresmu lebih tinggi"), grafik **Perjalanan Warasmu** (PSS-4 & PHQ-4), Jadwal Minggu Depan yang bisa digeser (dicek ulang terhadap batas keras).

### 7.4 Lega (stres & kesehatan mental)
| Komponen | Cara kerja |
|---|---|
| **Radar Stres** (AI) | Model prediksi **pribadi**: memperkirakan risiko stres rendah/sedang/tinggi dari jam kerja, hari tanpa libur, blok sepi, tidur, variasi waktu reaksi, suasana hati, dan pemicu. Dikalibrasi dengan PSS-4 mingguan. Awal: aturan sederhana; setelah data cukup: model belajar. Keluaran + alasan dari LLM. **Perkiraan risiko, bukan diagnosis** |
| **PSS-4** (mingguan, Minggu malam) | 4 pertanyaan tentang seminggu terakhir: (1) merasa tidak mampu mengendalikan hal penting, (2) yakin mampu menangani masalah pribadi*, (3) segala sesuatu berjalan sesuai keinginan*, (4) kesulitan menumpuk tak teratasi. Jawaban 0–4; butir * dibalik; total 0–16 (makin tinggi makin stres). **Tidak ada ambang resmi** → dibaca sebagai tren terhadap skor awal. [cek versi Indonesia tervalidasi & ketentuan pakai] |
| **Atasi 2 Menit** | Pemecahan masalah 4 langkah terstruktur via Gemini (bukan chat bebas): masalah → 3 langkah kecil berbasis data pengemudi → pilih satu (bisa masuk jadwal) → besok ditanya "membantu?" |
| **Jeda Napas** | Napas lambat 1–2 menit, animasi + getar |
| **Bantuan** | Kontak teman/paguyuban, puskesmas, Healing119 (119 ext 8) |
| **PHQ-4** (bulanan) | Skrining cemas & depresi → rujukan bila tinggi |
| **Protokol krisis** | Tanda/kata krisis → langsung tampilkan Healing119 & kontak darurat |
| **Muncul otomatis** | Suasana hati ≥4 tiga hari, risiko Radar Stres tinggi, atau PSS-4 naik dua minggu |

### 7.5 Komunitas
Pengurus membuat kelompok + kode undangan; hanya melihat agregat (≥10 pengemudi per sel); butuh persetujuan "komunitas" dari tiap anggota.

---

## 8. Peringatan Waras (notifikasi)

**Aturan keselamatan**: notifikasi **hanya memberi tahu** — teks sependek mungkin, **tanpa pertanyaan, tanpa tombol aksi** (UU LLAJ mewajibkan konsentrasi penuh saat mengemudi). Pertanyaan baru muncul di dalam aplikasi setelah pengemudi berhenti. Tiap jenis dikirim **sekali**, tidak diulang.

| Kapan | Notifikasi | Saluran |
|---|---|---|
| ±15 menit sebelum jam berangkat biasa | 🔔 "Cek Waras dulu sebelum narik" | Push |
| 3,5 jam narik tanpa jeda | 🔔 "30 menit lagi waktunya istirahat. Mulai cari tempat berhenti." | Push |
| 4 jam narik tanpa jeda | 🔔 "Sudah 4 jam narik tanpa jeda. Waktunya istirahat minimal 30 menit." | Push |
| 30 menit sebelum batas harian | 🔔 "Batas narikmu hari ini tinggal 30 menit." | Push |
| Jam tidur yang disarankan | 🔔 "Waktunya istirahat malam, besok mulai jam …" | Push |
| Saat dibuka setelah berhenti | "Tadi sempat istirahat berapa menit?" (≥30 menit menghitung ulang 4 jam) + KSS (≥7 jangan lanjut · 6 istirahat singkat · lainnya lanjut setelah 30 menit) + opsional Tes Reaksi | Di aplikasi |
| Indeks Waras merah/kuning | "Jangan berkendara dulu, tidur 20 menit" / "Istirahat 20 menit dulu" | Di aplikasi |
| Tidur <6 jam · kantuk tinggi 3 hari · 7 hari tanpa libur | Jadwal lebih ringan / saran kurangi jam / ambil hari libur | Beranda |
| Pola stres mengkhawatirkan | Lega muncul otomatis | Beranda |
| PHQ-4 tinggi / tanda krisis | Rujukan & Healing119 | Di aplikasi |

Batas: selama narik maksimal 3 push; total maksimal 5 push/hari; semua bisa diatur/dimatikan. Teknis: **Web Push** via service worker (Chrome Android; iPhone hanya jika dipasang sebagai PWA).

---

## 9. Data, privasi & kepatuhan hukum

| Hal | Rancangan |
|---|---|
| Data yang disimpan | Akun, jam kerja, order per blok, pendapatan (opsional, kasar), kantuk, suasana hati, tidur, hasil tes (angka), PERCLOS (angka), stres & pemicu, PSS-4, PHQ-4, jadwal |
| Tidak disimpan | Gambar/video wajah, tangkapan layar, data penumpang, GPS, transkrip suara, akun aplikasi ojol |
| UU PDP 27/2022 | Data kesehatan = data spesifik → persetujuan eksplisit & terpisah, kebijakan privasi, tujuan terbatas, hapus akun, pemberitahuan kebocoran ≤3×24 jam (Pasal 46), penilaian dampak sederhana (Pasal 34) |
| Gemini paket gratis | Data yang dikirim dapat dipakai Google untuk pengembangan produk → kirim seminimal mungkin, tanpa identitas; diungkap di kebijakan privasi |
| Template | Framework boleh; dilarang template/UI kit jadi; aset buatan sendiri |
| Promosi | Logo aplikasi ojol tidak ditampilkan; disamarkan di video |
| Klaim medis | Alat kesejahteraan, bukan alat diagnosis/pengobatan |
| Keselamatan berkendara | Diam saat berkendara; notifikasi tanpa interaksi |
| Lisensi | MediaPipe Apache 2.0; sumber BMKG dicantumkan (jika dipakai); PHQ bebas pakai; PSS-4 & KSS dicek ketentuannya |

Draf kebijakan privasi, teks persetujuan, lembar persetujuan uji lapangan, dan penilaian dampak: lihat `narik-waras-privasi.md` (abaikan bagian Foto Narik/Samarkan di sana — sudah dihapus).

---

## 10. Arsitektur teknis

| Lapisan | Pilihan |
|---|---|
| Frontend | **Next.js (App Router) + TypeScript + Tailwind**, PWA, responsif HP & laptop |
| AI di perangkat | **MediaPipe Face Landmarker** (web worker) untuk Cek Mata; **Web Speech API** untuk suara → teks |
| Backend | Next.js Route Handlers di Vercel (memegang kunci rahasia) |
| Database & login | **Supabase**: Postgres, Auth (Google/email), Row Level Security |
| AI server | **Gemini API paket gratis** (model Flash terbaru di paket gratis): penjelasan jadwal, Atasi 2 Menit, wawasan, cadangan pembaca angka suara |
| Model & jadwal | TypeScript di `packages/models` (alertness, quartile, stress-radar, scheduler) + unit test |
| Notifikasi | Web Push (service worker) + penjadwal (Vercel Cron) |
| Hosting | Vercel (Hobby) + Supabase (gratis) + **ping harian** agar Supabase tidak dijeda |

**Monorepo**: `apps/web` · `packages/models` · `packages/ui` · `supabase/` (migrasi, RLS, seed) · `docs/`.

**Tabel utama**: `profiles` · `driver_settings` (aplikasi, BBM, batas jam, jam berangkat) · `consents` · `shifts` · `breaks` · `block_logs` (blok, jumlah order, label ramai) · `busy_hours` (Garis Waktu Ramai) · `daily_summaries` (pendapatan opsional + sumbernya, berat/ringan) · `checkins` (KSS, suasana hati, tidur, perangkat) · `pvt_results` · `eye_metrics` · `waras_index` · `stress_logs` (pemicu) · `stress_risk` (Radar Stres) · `pss4` · `screenings` (PHQ-4) · `coping_actions` · `plans` (harian/mingguan) · `push_subscriptions` · `communities` · `community_members`.

**Login**: Google/email + akun demo pengemudi & pengurus (tombol "Coba sebagai juri"); sesi panjang + opsi PIN 4 digit. Setelah lomba: OTP nomor HP.

Detail skema SQL, RLS, endpoint, dan deploy: `narik-waras-arsitektur.md` (abaikan bagian Foto Narik/`orders`/`/api/extract` — sudah dihapus).

---

## 11. Pembagian tugas & jadwal

| Orang | Peran | Jobdesk |
|---|---|---|
| **A** | Backend & AI Engineer | Database Supabase + RLS + login + akun demo; **logika/AI semua fitur**: Tes Reaksi, Cek Mata/PERCLOS, Indeks Waras, perkiraan tidur, kuartil ramai, model kewaspadaan, Radar Stres, penyusun jadwal + tes otomatis, pengubah suara → angka, Atasi 2 Menit + protokol krisis, agregat Komunitas, Web Push + penjadwal; API; contoh koneksi data untuk B & C; impor data demo; README teknis |
| **B** | UI/UX Designer & Frontend Developer | Design system; desain + frontend **layar inti** (Beranda, Cek Waras, Narik + Tutup Hari + Garis Waktu Ramai, Jadwal) HP & laptop; komponen dasar untuk semua; animasi (Tes Reaksi, meter mata, Jeda Napas); sambung halaman ke data sederhana; deploy Vercel; animasi layar untuk video |
| **C** | UI/UX Designer & User Researcher | Riset: rekrut 10 pengemudi, persetujuan, uji coba 7 hari, wawancara, uji kegunaan; olah data uji (spreadsheet); identitas visual (logo, ikon, ilustrasi, **karakter pendamping**); desain + frontend **layar pendukung** (Lega, Onboarding, Profil, Komunitas, Landing, Privasi); isi Lega & teks UI; data demo & QA; video; deck & presentasi final |

**Tenggat antar orang**: C→B logo & karakter 7 Des · A→B/C contoh koneksi data 8 Des · B→semua komponen dasar 9 Des · B layar inti 12 Des.

| Tanggal | A | B | C |
|---|---|---|---|
| 6–7 Des | Repo, Supabase, tabel, RLS, login, deploy awal | Design system, wireframe | Rekrut pengemudi, persetujuan, logo & karakter |
| 8–10 Des | Contoh koneksi; Narik & Tutup Hari; Tes Reaksi + Cek Mata + Indeks Waras | Komponen dasar; frontend Beranda, Cek Waras, Narik | Uji coba 7 hari mulai; wawancara; desain Onboarding & Lega |
| 11–13 Des | Model kewaspadaan, kuartil, Radar Stres, penyusun jadwal + tes; Lega; Web Push | Frontend Jadwal; animasi | Frontend Onboarding & Lega; desain Profil, Komunitas, Landing; olah data; storyboard |
| 14–15 Des | Sambung semua; Komunitas; impor data demo | Versi laptop, polesan, deploy | Frontend halaman pendukung; uji kegunaan; data demo; syuting |
| 16–17 Des | Bug, README | Polesan akhir | QA, edit video, deck |
| 18 Des | **Kumpulkan bersama** | | |

**Jika waktu mepet, potong berurutan**: Komunitas → geser blok Jadwal Minggu → Jeda Napas → Radar Stres versi model (sisakan aturan sederhana). **Tidak boleh dipotong**: Cek Waras + Cek Mata, Narik + Tutup Hari, Jadwal Besok, Peringatan 3,5/4 jam, Lega (Atasi 2 Menit + protokol krisis), PSS-4.

---

## 12. Rencana validasi lapangan
| Uji | Cara | Gagal kalau |
|---|---|---|
| Pola kerja & ramai | 10 pengemudi (Semarang) memakai aplikasi/formulir 7 hari: jam kerja, order per blok, Garis Waktu Ramai | Tidak ada perbedaan ramai/sepi antar-jam |
| Stres | Suasana hati harian + PSS-4 di awal & akhir | — (data deskriptif untuk pitch) |
| Cek Mata + Tes Reaksi | Anggota tim: pagi setelah tidur cukup vs setelah tidur larut (jangan paksakan kurang tidur berbahaya) | Hasil tidak berbeda → Cek Mata hanya pendukung visual |
| Wawancara | Kapan & kenapa pulang; pernah mengantuk di jalan; pakai berapa aplikasi; pernah lihat pengingat istirahat Gojek, diikuti atau tidak; mau isi Tutup Hari tiap malam? | Mayoritas tidak mau mengisi |
| Uji kegunaan | 3 pengemudi mencoba prototipe | Tidak bisa menyelesaikan Cek Waras/Tutup Hari tanpa bantuan |

Etika: persetujuan, identitas disamarkan, **tidak meminta memakai HP saat berkendara**, tanda terima kasih bila memungkinkan.

---

## 13. Cerita ke juri & video
| Selalu katakan | Jangan katakan |
|---|---|
| Lelah, kantuk, stres, hari libur yang hilang | "Meningkatkan pendapatan ojol" |
| Bagian yang bisa dikendalikan pengemudi: hubungannya dengan aplikasi | "Akar masalahnya aplikasi" |
| Aplikasi tahu kapan mengingatkan dan kapan diam | Fitur yang dipakai sambil berkendara |
| "Data uji pengemudi Semarang menunjukkan…" | Angka yang belum diuji |

**Storyboard ±3 menit**: kait (Pak Budi subuh sampai larut; angka dari data uji asli) → 3 angka (51% · 55,5% · 50,3%) + stres lokal → masalah inti → **Cek Waras** (Tes Reaksi + Cek Mata, Indeks Waras kuning) → **diam di jalan + notifikasi 3,5/4 jam yang hanya memberi tahu** → **Tutup Hari** (15 detik) → **Jadwal Waras** (rencana besok menyesuaikan lelah & stres) → **Lega** (Radar Stres → Atasi 2 Menit) → tab Minggu (Perjalanan Warasmu) → bukti uji → Pak Budi pulang bertemu keluarga + "Know When to Stop."

**Desain** (dari pola juara ReLife, Scope, Sejiwa): karakter pendamping yang ekspresinya mengikuti kondisi (segar–mengantuk–minta pulang), warna konsisten, kartu besar, biru tenang untuk Lega; **tanpa streak/poin**. Detail: `referensi-desain-juara-2026.md`.

---

## 14. Pesaing & pertanyaan juri
| Pertanyaan | Jawaban |
|---|---|
| "Gojek sudah punya pengingat istirahat." | Pengingat hanya tahu lama online di satu aplikasi. Narik Waras memeriksa lelah dan stres sebelum berangkat, menghitung jam kerja dari semua aplikasi, dan menyusun kapan istirahat dan pulang. Walau pengingat ada, 51% tetap kerja 9–12 jam |
| "Grab punya AI/heatmap." | AI platform membantu platform memenuhi permintaan; Narik Waras membantu pengemudi tahu kapan berhenti |
| "Ini topik ekonomi?" | Kami tidak menyentuh tarif/order; yang kami tangani kelelahan, stres, dan batas kerja |
| "Bagaimana tahu pengemudi stres? Bisa bohong." | Pengemudi tak punya alasan berbohong (data untuk dirinya, tidak dibagikan). Stres diukur dari laporan harian, skala baku PSS-4, dan Radar Stres yang belajar dari pola kerja, tidur, dan kinerja tes. Kami sengaja tidak menebak dari wajah |
| "Main HP saat berkendara melanggar aturan." | Aplikasi diam saat berkendara; notifikasi hanya memberi tahu, tanpa tombol; pertanyaan muncul setelah berhenti |
| "Angka 4 jam/8 jam/7 jam dari mana?" | UU LLAJ Pasal 90 (acuan pembanding) dan konsensus AASM/SRS |
| "Privasi kamera?" | Diproses di HP, tidak ada gambar disimpan atau dikirim |
| "Bedanya dengan Excel/ChatGPT?" | Mengukur kondisi tubuh (tes reaksi, mata), menyusun jadwal dengan batas aman, dan memberi peringatan tepat waktu — bukan sekadar mencatat |

---

## 15. Klaim yang boleh & tidak boleh
| Boleh | Tidak boleh |
|---|---|
| "Separuh pengemudi (51%) bekerja 9–12 jam" | "Sebagian besar bekerja 9–12 jam tanpa libur" (menggabungkan dua angka) |
| "50,3% pernah mengalami kecelakaan kerja" | "Risikonya terus naik"; "kelelahan penyebab terbesar kecelakaan ojol" |
| "Penelitian lokal menemukan mayoritas ojol mengalami stres kerja sedang" | Satu angka stres nasional |
| "Salah satu bagian yang bisa dikendalikan pengemudi" | "Akar masalahnya aplikasi" |
| "Menurut pemberitaan, Perpres 27/2026 tidak mengatur jam kerja" | Klaim pasti sebelum naskah dicek |
| "UU LLAJ Pasal 90 sebagai acuan pembanding" | "Ojol wajib maksimal 8 jam menurut UU" |
| "Membantu mengenali dan mengelola lelah & stres" | "Mendeteksi/mendiagnosis/mengobati stres atau depresi" |
| "Tes kewaspadaan yang dipakai dalam riset kurang tidur" | "Alat medis"; "pasti mendeteksi kantuk" |
| "Radar Stres memperkirakan risiko" | "AI tahu pasti pengemudi stres" |
| Angka hasil uji sendiri + ukuran sampel | Angka ilustrasi seolah data nyata; "32% kecelakaan melibatkan ojol" |

---

## 16. Instruksi untuk AI
1. **Jangan mengarang data atau angka.** Setiap angka harus dari bagian 2 atau 20; angka baru wajib bersumber dan diberi tanda.
2. **Patuhi bagian 15.**
3. **Jaga poros Sub-Tema 3**: lelah, stres, batas kerja, digital wellbeing — bukan pendapatan/order.
4. **Prinsip produk tidak boleh dilanggar**: diam saat berkendara; notifikasi tanpa pertanyaan/tombol; tidak menambah jam; tanpa tangkapan layar & data penumpang; tidak menyimpan gambar wajah; agregat ≥10; tidak mendiagnosis.
5. **Parameter ilmiah** (Three-Process Model, PVT-B, PERCLOS, PSS-4) diambil dari sumbernya; jika tidak yakin tulis "perlu dicek".
6. **Aturan lomba**: tanpa template; aset sendiri; tim harus paham kode yang dibantu AI; monorepo.
7. Angka contoh di UI/demo diberi label "contoh".
8. Bahasa UI: Indonesia santai, singkat, ramah.

---

## 17. Yang sengaja dibuang
| Fitur | Alasan |
|---|---|
| Foto Narik (tangkapan layar) & Samarkan | Susah dikumpulkan, risiko data penumpang, merepotkan |
| Jam per order, tombol "+1 Order", membaca notifikasi ojol | Tidak diperlukan fokus Sub-Tema 3; menambah interaksi saat bekerja; tidak bisa di web |
| Pendapatan per jam presisi, kalimat "rugi Rp…" | Data tidak ada; bukan fokus |
| Ambang 1,25 / 0,75 | Angka karangan → diganti kuartil pribadi |
| Notifikasi bertanya / bertombol | Melanggar konsentrasi berkendara |
| Deteksi emosi wajah & nada suara | Validitas rendah / bukti belum ada |
| Catatan suara di Lega | Diganti ketukan pemicu |
| Cuaca sebagai faktor perkiraan | Kerumitan; tidak penting |
| Cek Detak, Peta Ramai Komunitas, Istirahat Waras, ringkasan suara Jawa, PDF | Dipindah ke setelah MVP |
| Claude API | Diganti Gemini paket gratis |

---

## 18. Yang masih harus dicek
- Naskah resmi **Perpres 27/2026** dan **UU 22/2009** (Pasal 90, 106, 283).
- Versi **PSS-4 bahasa Indonesia** tervalidasi & ketentuan pakai; ketentuan **KSS**.
- Ketentuan & batas **Gemini API paket gratis**; batas paket Vercel & Supabase.
- Cara kerja **pengingat istirahat Gojek** (tanya pengemudi saat wawancara).
- Teks lengkap studi stres lokal sebelum dikutip.
- Judul final (konfirmasi tim).

---

## 19. Glosarium
| Istilah | Arti |
|---|---|
| Narik | Bekerja mengambil order |
| Indeks Waras | Gabungan lelah + stres → hijau/kuning/merah |
| KSS | Karolinska Sleepiness Scale, skala kantuk 1–9 |
| PVT-B / Tes Reaksi | Tes kewaspadaan 3 menit; lapse = reaksi ≥355 ms |
| PERCLOS / Cek Mata | Persentase waktu mata tertutup >80% |
| Garis dasar pribadi | Nilai normal pengemudi dari 7 hari pertama |
| Zona/jam rawan | Jam dengan perkiraan kewaspadaan rendah |
| Jam ramai pribadi | Pola jam ramai dari order per blok (kuartil) + Garis Waktu Ramai |
| Radar Stres | Model AI pribadi yang memperkirakan risiko stres |
| PSS-4 | Skala stres 4 pertanyaan (0–16) |
| PHQ-4 | Skrining singkat cemas & depresi |
| Atasi 2 Menit | Pemecahan masalah 4 langkah |
| Tutup Hari | Layar ringkas saat Selesai Narik |
| Peringatan Waras | Notifikasi & peringatan keselamatan |
| PWA | Web yang bisa dipasang seperti aplikasi |
| RLS | Row Level Security (akses data per pengguna) |

---

## 20. Sumber
**Kondisi pengemudi**: IDEAS — https://rri.co.id/nasional/2451124/ideas-pendapatan-bersih-ojol-turun-drastis-pengeluaran-harian-naik · https://www.babelinsight.id/kondisi-kerja-pengemudi-ojek-online · https://ekonomi.republika.co.id/berita/tm6fwv423/survei-ideas-91-persen-pengemudi-ojol-terjerat-utang · Litbang Kompas — https://oto.detik.com/berita/d-8690868/survei-73-8-pengemudi-jadi-ojol-usai-tak-dapat-pekerjaan-formal · Garda — https://teknologi.bisnis.com/read/20260409/84/1965300/mitra-ojol-minta-gojek-grab-cs-bikin-fitur-yang-lebih-ramah-bagi-driver

**Stres ojol (lokal)**: https://journal.untar.ac.id/index.php/jmistki/article/view/10100 · https://journal.universitaspahlawan.ac.id/index.php/prepotif/article/download/47874/30130 · https://publikasi.dinus.ac.id/johhs/article/download/11390/5219/45002 · https://eprints2.undip.ac.id/id/eprint/49617/1/REPO%20ELZA.pdf

**Regulasi**: Perpres 27/2026 — https://rri.co.id/nasional/2382633/presiden-prabowo-teken-perpres-ojol-aplikator-8-persen-pengemudi-92-persen · https://teknologi.bisnis.com/read/20261109/84/2019784/bedah-isi-perpres-ojol-aturan-tarif-nasib-driver-dan-kewajiban-grab-gojek-cs · UU LLAJ Pasal 90 — https://pasal.id/peraturan/uu/uu-no-22-tahun-2009/pasal-90 · UU PDP — https://jdih.komdigi.go.id/produk_hukum/view/id/832/t/undangundang+nomor+27+tahun+2022

**Kelelahan & alat ukur**: KNKT — https://www.cnbcindonesia.com/news/20260129103626-4-706283/knkt-bongkar-borok-kecelakaan-lalin-di-ri-tak-terduga-ternyata-ini · KSS — https://pmc.ncbi.nlm.nih.gov/articles/PMC10636256/ · PVT-B — https://pmc.ncbi.nlm.nih.gov/articles/PMC3197786 · PERCLOS — https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10108649/ · Three-Process Model — https://cdn.craft.cloud/ca2895c5-8327-4824-8f06-e3438db1d6b7/assets/1.-Three-Process-Model-of-Alertness-Akerstedt-Folkard-Portin-2004.pdf · Tidur ≥7 jam — https://pmc.ncbi.nlm.nih.gov/articles/PMC4434546/

**Stres & intervensi**: Problem-solving therapy — https://pubmed.ncbi.nlm.nih.gov/19299058/ · Latihan napas — https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9828383/ · PPG & stres (alasan Cek Detak ditunda) — https://www.ncbi.nlm.nih.gov/pmc/articles/PMC9695300/ · Lisensi PHQ — https://cdn.jsdelivr.net/npm/psytools@0.6.3/SOURCES.md

**Teknologi**: MediaPipe Face Landmarker — https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker/web_js

**File pendukung di folder**: `narik-waras-arsitektur.md` (SQL/endpoint/deploy) · `narik-waras-privasi.md` (kebijakan privasi & persetujuan) · `tugas-A-developer.md` · `referensi-desain-juara-2026.md` · `bedah-juara-techcomfest-2026.md` · `RULEBOOK.md`
