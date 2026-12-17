# Paket Prompt — Membangun Web Narik Waras

Untuk agen AI coding (Claude Code / Cursor / sejenisnya). Dipakai **berurutan**: satu tahap selesai, dicek, di-commit, baru lanjut tahap berikutnya.
Sumber kebenaran: `NARIK-WARAS-FINAL.md` (6 Des 2026).

## Cara pakai
1. Buat repo, lalu taruh `NARIK-WARAS-FINAL.md` di `docs/` (beserta `narik-waras-arsitektur.md` dan `narik-waras-privasi.md` kalau ada).
2. Tempel **Prompt 0** di awal setiap sesi agen baru.
3. Jalankan Prompt 1 → 11 satu per satu. Setelah tiap tahap: jalankan aplikasinya, coba di HP, baru commit.
4. Setiap anggota tim harus **membaca dan paham** kode hasil agen. Rulebook mewajibkan kalian bisa menjelaskan kode saat final.

> ⚠️ Lihat bagian **"Hal teknis yang perlu dicek"** di paling bawah sebelum mulai. Ada 3 hal di dokumen final yang perlu disesuaikan.

---

## Prompt 0 — Konteks (tempel di awal setiap sesi)

```
Kamu membantu tim 3 orang membangun web app "Narik Waras" untuk lomba
Web Application TECHCOMFEST 2027 (Sub-Tema 3: Smart Lifestyle & Digital
Wellbeing). Tenggat 18 Desember 2026.

WAJIB baca dulu: docs/NARIK-WARAS-FINAL.md, terutama bagian 0, 5, 7, 8,
9, 10, 15, 16. Dokumen itu sumber kebenaran; kalau instruksiku bertentangan
dengan dokumen, tanyakan dulu.

Aturan yang tidak boleh dilanggar:
1. Jangan mengarang data, angka, atau parameter ilmiah. Parameter Three-Process
   Model, PVT-B, PERCLOS, PSS-4, PHQ-4 diambil dari sumber di dokumen bagian 20.
   Kalau tidak yakin, tulis TODO "perlu dicek" di kode, jangan menebak.
2. Prinsip produk: aplikasi diam saat berkendara; notifikasi hanya memberi tahu
   (tanpa pertanyaan, tanpa tombol aksi); tidak pernah menyarankan menambah jam
   kerja; tanpa tangkapan layar & data penumpang; tidak menyimpan gambar wajah;
   agregat komunitas hanya jika >=10 anggota; tidak mendiagnosis.
3. Aturan lomba: DILARANG template dan UI kit jadi (jangan pakai shadcn/ui,
   DaisyUI, Flowbite, template Vercel, dsb). Semua komponen dibuat sendiri
   dengan Tailwind. Framework boleh.
4. Angka contoh di UI/data demo selalu diberi label "contoh".
5. Bahasa UI: Indonesia santai, singkat, ramah. Kode & komentar: Inggris boleh.
6. Kode harus sederhana dan mudah dijelaskan mahasiswa/siswa. Hindari abstraksi
   berlebihan. Setiap modul logika punya unit test.

Stack: Next.js (App Router) + TypeScript + Tailwind, PWA; Supabase (Postgres,
Auth, RLS); Gemini API paket gratis (hanya di server); MediaPipe Face Landmarker
(di browser); Web Push; hosting Vercel. Monorepo:
apps/web · packages/models · packages/ui · supabase/ · docs/.

Kerjakan HANYA tahap yang kuminta. Di akhir, tulis ringkasan: file yang dibuat,
cara mencoba, dan hal yang belum selesai/perlu dicek.
```

---

## Prompt 1 — Fondasi: monorepo, database, login, deploy

```
Tahap 1: fondasi.

1. Buat monorepo (pnpm workspaces): apps/web (Next.js App Router + TS +
   Tailwind), packages/models (TS murni + Vitest), packages/ui (komponen
   bersama), supabase/, docs/.
2. Supabase: tulis migrasi SQL untuk tabel di dokumen bagian 10: profiles,
   driver_settings, consents, shifts, breaks, block_logs, busy_hours,
   daily_summaries, checkins, pvt_results, eye_metrics, waras_index,
   stress_logs, stress_risk, pss4, screenings, coping_actions, plans,
   push_subscriptions, communities, community_members.
   - Semua tabel data pengemudi: kolom user_id + RLS "hanya pemilik yang bisa
     select/insert/update/delete".
   - profiles.role: 'driver' | 'organizer'.
   - Pengurus TIDAK bisa membaca baris anggota; agregat komunitas lewat
     fungsi/view SECURITY DEFINER yang mengembalikan hasil hanya jika
     jumlah anggota yang setuju >= 10 (tahap 9).
   - Simpan waktu dalam timestamptz; zona waktu tampilan Asia/Jakarta.
3. Auth: login Google + email (magic link). Tombol "Coba sebagai juri" yang
   masuk ke akun demo pengemudi dan akun demo pengurus (kredensial demo
   disimpan di env server, bukan di kode klien).
4. Kerangka layout: navigasi bawah di HP (Beranda, Narik, Jadwal, Lega,
   Profil), sidebar di laptop (>=1024px). Halaman masih kosong (placeholder).
5. PWA: manifest + service worker dasar (belum push).
6. Siapkan .env.example (SUPABASE_URL, SUPABASE_ANON_KEY,
   SUPABASE_SERVICE_ROLE_KEY, GEMINI_API_KEY, VAPID_PUBLIC_KEY,
   VAPID_PRIVATE_KEY, DEMO_*). Kunci rahasia hanya dipakai di server.
7. Tulis langkah deploy ke Vercel di docs/deploy.md.

Selesai kalau: bisa login (Google/email/demo), RLS teruji (user A tidak bisa
membaca data user B — tulis skrip tes SQL atau tes integrasi), dan aplikasi
kosong ter-deploy.
```

---

## Prompt 2 — Design system & komponen dasar

```
Tahap 2: design system di packages/ui, lalu terapkan ke layout.

Gaya: "warm editorial minimalism with Apple-like clarity".
- Palet dua warna: hijau tua sebagai warna gelap utama (usulan #123B2E) dengan
  gradasi halus + tekstur grain tipis untuk hero/header; kartu krem hangat
  (#F4EFE6); SATU warna aksen (usulan kuning lampu #F5B83D).
- Warna status Indeks Waras (hijau/kuning/merah) KHUSUS untuk status, jangan
  dipakai untuk dekorasi. Status selalu disertai teks + ikon, bukan warna saja.
- Bagian Lega memakai biru tenang (sesuai dokumen bagian 13).
- Tipografi: Plus Jakarta Sans (self-host via next/font). Judul tebal, rapat;
  teks isi minimal 16px.
- Kartu bersudut besar (24px), ruang kosong lega, bayangan halus,
  tombol pill dengan ikon panah.
- Satu tindakan utama per layar.

Ramah pengguna (wajib):
- Kontras teks minimal 4,5:1 (WCAG 2.1 SC 1.4.3); cek setiap pasangan warna
  dan tulis hasil rasio kontrasnya di docs/design-system.md.
- Target sentuh minimal 48x48px (dipakai di luar ruangan, tangan bisa basah).
- Ikon selalu dengan label teks.
- Hormati prefers-reduced-motion.
- Mobile-first (360px), tetap rapi di laptop.

Buat komponen sendiri (tanpa UI kit): Button (primary/secondary/ghost),
Card, StatusBadge (Indeks Waras), BigActionButton (tombol utama Beranda yang
berganti label), Stepper (-/+), ScaleSelector (wajah 1–9 dan skala 1–5),
BottomNav, Sheet/Modal, Accordion, Toast, EmptyState, Skeleton.
Buat halaman /dev/ui yang menampilkan semua komponen.

Karakter pendamping: siapkan komponen <Companion mood="segar|lelah|mengantuk|
minta-pulang|tenang" /> yang menerima gambar dari folder public/companion/
(gambar disiapkan tim, sementara pakai placeholder bentuk sederhana).
```

---

## Prompt 3 — Cek Waras & Indeks Waras

```
Tahap 3: Cek Waras (dokumen bagian 7.1).

Alur layar (satu pertanyaan per layar, bisa kembali):
1. Kantuk: KSS 1–9 dengan wajah + label. Teks label KSS ambil dari sumber
   (Åkerstedt & Gillberg); terjemahan Indonesia tandai "perlu dicek".
2. Suasana hati 1–5 (1 tenang ... 5 sangat tertekan), boleh dilewati.
3. Tidur: perkiraan otomatis = jam Selesai Narik terakhir -> jam sekarang.
   Tampilkan "Semalam tidur sekitar 22.30–05.30 (7 jam), benar?"
   [Benar] [Ubah]. Cadangan: slider jam tidur.
4. Tes Reaksi (PVT-B) 3 menit:
   - Ambil parameter dari Basner dkk. 2011 (PVT-B): rentang jeda antar-stimulus,
     ambang lapse 355 ms, aturan false start. Tulis sumbernya di komentar.
   - Ukur dengan performance.now() dan event pointerdown.
   - Hasil: median waktu reaksi, jumlah lapse, false start, jenis perangkat
     (touch/mouse/keyboard).
5. Cek Mata (berjalan bersamaan dengan Tes Reaksi):
   - MediaPipe Face Landmarker (tasks-vision) dimuat HANYA di halaman ini.
   - Hitung keterbukaan mata per frame (blendshape eyeBlinkLeft/Right atau
     eye aspect ratio), lalu PERCLOS = persentase waktu mata tertutup >80%
     (definisi dari sumber di dokumen bagian 20), plus jumlah kedipan panjang.
   - Tampilkan meter keterbukaan mata kecil (bagus untuk video demo).
   - TIDAK ada gambar yang disimpan/dikirim; hanya angka.
   - Kamera ditolak/tidak ada wajah -> Tes Reaksi tetap jalan, tandai
     "Cek Mata tidak tersedia".
6. Hasil: Indeks Waras hijau/kuning/merah + pesan + karakter pendamping.

Logika di packages/models/src/waras-index.ts (+ unit test):
- Aturan persis seperti dokumen bagian 7.1 (merah/kuning/hijau).
- Garis dasar pribadi = median & sebaran dari 7 hari pertama, PER jenis perangkat.
- Sebelum garis dasar terbentuk: pakai KSS, tidur, suasana hati saja; sinyal
  objektif hanya ditampilkan.
- Definisi "jauh lebih buruk dari garis dasar" belum ada di dokumen -> buat
  konstanta yang mudah diubah + TODO "disetel dari data uji".

Simpan ke checkins, pvt_results, eye_metrics, waras_index.
Merah: tampilkan "Jangan berkendara dulu" dengan jelas.
```

---

## Prompt 4 — Narik & Tutup Hari

```
Tahap 4: Narik & Tutup Hari (dokumen bagian 7.2). Tanpa tangkapan layar.

1. Beranda: BigActionButton berganti sesuai status: Cek Waras -> Mulai Narik
   -> (saat narik) Jeda / Selesai.
2. Layar Narik saat aktif: timer besar + pesan "Narik Waras diam selama kamu
   di jalan". Tanpa animasi yang menarik perhatian.
3. Jeda: tanya jumlah order blok ini (Stepper -/+). Saat lanjut, catat break.
   Setelah berhenti: "Tadi sempat istirahat berapa menit?" (>=30 menit
   mereset hitungan 4 jam) + KSS singkat (>=7 jangan lanjut, 6 istirahat
   singkat, lainnya boleh lanjut).
4. Lupa tekan Mulai -> tanya jam mulai. Lupa Selesai -> tanya di Cek Waras besok.
5. Tutup Hari (target selesai ±15 detik, semua boleh dilewati):
   - Konfirmasi jam mulai/selesai.
   - Garis Waktu Ramai: baris jam kerja hari ini, ketuk jam yang terasa ramai.
   - Pendapatan opsional: ketik / pilih rentang (<100rb, 100–150rb, 150–200rb,
     >200rb) / suara.
   - "Hari ini terasa berat atau ringan?" + pemicu stres (daftar di dokumen).
6. Suara: Web Speech API bila tersedia; ambil angka dengan regex sederhana
   ("150 ribu, 18 order"); kalau gagal, cadangan ke Gemini di server
   (kirim teks saja, tanpa identitas). Transkrip tidak disimpan.
   Sembunyikan tombol suara di browser yang tidak mendukung.
7. Rekap Hari Ini: jam kerja vs batas harian, jumlah istirahat, order per blok,
   label Ramai/Biasa/Sepi.

Logika di packages/models (+ unit test):
- shift-time.ts: hitung lama narik sejak istirahat >=30 menit terakhir,
  total jam kerja harian.
- quartile.ts: label Ramai/Biasa/Sepi dengan kuartil pribadi (25% teratas
  Ramai, 25% terbawah Sepi), minggu pertama pakai pilihan pengemudi.
```

---

## Prompt 5 — Model kewaspadaan, Radar Stres, penyusun jadwal

```
Tahap 5: logika inti di packages/models. Tanpa UI. Semua dengan unit test.

1. alertness.ts — Three-Process Model of Alertness (Åkerstedt, Folkard &
   Portin 2004). AMBIL persamaan dan parameter (proses S, C, U, ambang)
   dari paper di dokumen bagian 20. Jangan mengarang. Kalau ada parameter
   yang tidak bisa dipastikan, berhenti dan laporkan ke saya.
   Masukan: jam bangun, lama tidur, jam kerja beberapa hari terakhir.
   Keluaran: kurva kewaspadaan per 30 menit + daftar zona rawan kantuk.
   Kalibrasi harian sederhana dengan Indeks Waras pagi (geser kurva),
   didokumentasikan sebagai pendekatan tim, bukan bagian dari paper.
2. stress-radar.ts — versi AWAL aturan sederhana (dokumen 7.4): faktor jam
   kerja, hari tanpa libur, blok sepi, tidur, variasi waktu reaksi, suasana
   hati, pemicu -> risiko rendah/sedang/tinggi + daftar alasan.
   Bobot = konstanta yang mudah diubah + TODO "dikalibrasi dengan PSS-4".
   Siapkan antarmuka agar nanti bisa diganti model belajar.
3. scheduler.ts — slot 30 menit untuk besok dan 7 hari ke depan.
   Batas keras (dokumen 7.3), masing-masing dengan tes:
   - total narik <= batas harian pengemudi (bawaan 8 jam)
   - istirahat >=30 menit setiap <=4 jam narik
   - tidur >=7 jam sebelum mulai besok
   - tidak ada blok narik di zona rawan kantuk
   - usulan >=1 hari libur per minggu
   - TIDAK PERNAH menambah jam di atas batas (tes khusus untuk ini)
   Preferensi: narik di jam ramai pribadi, istirahat di jam sepi/zona rawan.
   Risiko stres tinggi atau suasana hati 4–5 -> jadwal lebih ringan.
   Algoritma greedy yang mudah dijelaskan; tulis penjelasannya di
   docs/scheduler.md.
4. validatePlan(plan) — dipakai juga saat pengemudi menggeser blok di UI.
```

---

## Prompt 6 — Halaman Jadwal

```
Tahap 6: halaman Jadwal (dokumen 7.3), memakai packages/models.

Tab "Besok":
- Garis waktu vertikal: narik / istirahat / pulang / tidur; zona rawan diarsir.
- Kartu penjelasan singkat dari Gemini (route handler server). Kirim hanya
  ringkasan angka tanpa identitas. Prompt Gemini: bahasa Indonesia santai,
  maksimal 2 kalimat, tidak pernah menyarankan menambah jam, tidak memberi
  saran medis. Kalau Gemini gagal/kuota habis: pakai teks template.
- Tampilkan alasan: "Istirahat 13.00–14.30: jam rawan ngantukmu dan biasanya sepi."

Tab "Minggu":
- Ringkasan pekan: jam kerja vs batas, hari libur, rata-rata tidur vs 7 jam,
  jumlah pagi hijau/kuning/merah.
- Peta aktivitas (hari x jam) dibuat sendiri dengan CSS grid.
- Wawasan tubuh–pikiran: hanya menampilkan pola data pengemudi sendiri,
  tanpa klaim sebab-akibat.
- Grafik "Perjalanan Warasmu" (PSS-4 & PHQ-4) — boleh pakai library grafik
  (Recharts) karena itu library, bukan template; styling sendiri.
- Jadwal Minggu Depan bisa digeser; setiap perubahan dicek validatePlan,
  pelanggaran ditampilkan jelas dan tidak bisa disimpan.
```

---

## Prompt 7 — Lega (stres & kesehatan mental)

```
Tahap 7: Lega (dokumen 7.4). Warna biru tenang.

1. Radar Stres: tampilkan risiko + alasan (dari stress-radar.ts). Label
   "perkiraan risiko, bukan diagnosis".
2. PSS-4 mingguan (Minggu malam): 4 butir, skor 0–4, butir 2 & 3 dibalik,
   total 0–16. Teks butir ambil dari versi resmi; versi Indonesia tandai
   "perlu dicek versi tervalidasi". Tidak ada ambang resmi -> tampilkan tren
   terhadap skor awal.
3. PHQ-4 bulanan: teks resmi (Kroenke dkk.), skor dan kategori sesuai sumber;
   versi Indonesia tandai "perlu dicek". Skor tinggi -> tawarkan rujukan.
4. Atasi 2 Menit: alur 4 langkah TERSTRUKTUR (bukan chat bebas):
   (1) pilih/tulis masalah, (2) Gemini memberi tepat 3 langkah kecil dalam
   JSON berdasarkan ringkasan data pengemudi, (3) pengemudi memilih satu
   (opsi "masukkan ke jadwal"), (4) besok ditanya "membantu?".
   Validasi JSON; kalau gagal, pakai daftar langkah cadangan.
5. Jeda Napas: animasi napas lambat 1–2 menit + navigator.vibrate bila ada.
6. Bantuan: kontak teman/paguyuban (diisi pengemudi), puskesmas, Healing119.
   Nomor ditaruh di satu file konfigurasi dengan TODO "verifikasi nomor resmi".
7. Protokol krisis: daftar kata/tanda krisis dicek SEBELUM teks dikirim ke
   Gemini. Jika cocok -> hentikan alur, jangan panggil Gemini, tampilkan layar
   bantuan darurat. Tulis unit test untuk fungsi ini.
8. Lega muncul otomatis di Beranda jika: suasana hati >=4 tiga hari, risiko
   Radar tinggi, atau PSS-4 naik dua minggu berturut.
```

---

## Prompt 8 — Peringatan Waras (Web Push)

```
Tahap 8: notifikasi (dokumen bagian 8).

1. Push: service worker + library web-push + VAPID. Simpan langganan di
   push_subscriptions. Izin diminta HANYA setelah pengemudi menekan tombol
   "Aktifkan pengingat" di onboarding/profil.
2. Isi notifikasi persis seperti tabel dokumen bagian 8. Aturan: teks pendek,
   TANPA pertanyaan, TANPA tombol aksi (actions kosong).
3. Penjadwal: endpoint /api/cron/alerts (dilindungi secret) yang mengecek:
   15 menit sebelum jam berangkat; 3,5 jam & 4 jam narik tanpa jeda >=30 menit;
   30 menit sebelum batas harian; jam tidur. Tiap jenis sekali per hari
   (catat di tabel). Batas: maks 3 push selama narik, maks 5 per hari.
   Panggil endpoint ini tiap 5 menit dari penjadwal eksternal (lihat catatan
   teknis di bawah file ini — jangan bergantung pada Vercel Cron Hobby).
4. Cadangan di aplikasi: peringatan yang sama muncul sebagai banner saat
   aplikasi dibuka (juri bisa menolak izin notifikasi).
5. Profil: atur/matikan tiap jenis notifikasi.
6. Catat di UI: di iPhone notifikasi hanya jalan kalau web dipasang ke
   Layar Utama.
```

---

## Prompt 9 — Komunitas (pengurus)

```
Tahap 9: Komunitas (dokumen 7.5). Boleh dipotong kalau waktu mepet.

- Pengurus membuat kelompok -> kode undangan. Pengemudi bergabung dari Profil
  dan harus mencentang persetujuan "komunitas" secara terpisah.
- Dashboard pengurus: rata-rata jam kerja, % tanpa libur, tren kantuk.
- Data hanya dari fungsi agregat SECURITY DEFINER; sel/angka ditampilkan
  hanya jika >=10 anggota yang setuju; jika kurang tampilkan
  "Data belum cukup untuk ditampilkan (minimal 10 anggota)".
- Tes: pengurus tidak bisa membaca baris pengemudi mana pun.
```

---

## Prompt 10 — Landing, onboarding, profil, privasi

```
Tahap 10.

1. Landing (publik): hero dengan judul besar + karakter pendamping,
   kalimat inti "Aplikasi mengatur kapan order datang. Narik Waras membantu
   pengemudi mengatur kapan dirinya berhenti.", tagline "Know When to Stop.",
   3 angka dari dokumen bagian 2.2 (51% · 55,5% · 50,3%) DENGAN sumber kecil
   di bawahnya (IDEAS, Des 2025), cara kerja 3 langkah, prinsip keselamatan &
   privasi (accordion), tombol "Coba sebagai juri". Patuhi bagian 15:
   jangan gabungkan angka, jangan klaim medis, jangan tampilkan logo aplikasi ojol.
2. Onboarding (dokumen 6.1): aplikasi yang dipakai, BBM, batas jam harian
   (bawaan 8 jam), jam berangkat biasa, cek awal (jam kerja minggu lalu, hari
   libur, PHQ-4, PSS-4), persetujuan terpisah (kesehatan, kamera, notifikasi,
   komunitas) disimpan di consents dengan versi teks.
3. Profil: ubah pengaturan, unduh data saya (JSON), hapus akun + semua data.
4. Halaman Kebijakan Privasi dari docs/narik-waras-privasi.md (abaikan bagian
   Foto Narik/Samarkan). Sebutkan bahwa teks yang dikirim ke Gemini paket
   gratis dapat dipakai Google, dan apa saja yang dikirim.
```

---

## Prompt 11 — Data demo, performa, README

```
Tahap 11: siap dinilai juri.

1. Seed data demo 30 hari untuk akun demo pengemudi & pengurus (minimal 10
   anggota demo agar dashboard komunitas tampil). Semua data demo diberi
   penanda is_demo dan label "contoh" di UI. Jangan pakai angka yang terlihat
   seperti data uji asli.
2. Performa: target Lighthouse mobile >= 90 di halaman publik & Beranda.
   MediaPipe & grafik dimuat lazy. Gambar dioptimalkan. Laporkan skornya.
3. Ketahanan: kamera ditolak, notifikasi ditolak, Gemini gagal, offline
   sebentar — semua punya pesan ramah dan jalur cadangan.
4. Uji manual di Chrome Android dan laptop; buat checklist di docs/qa.md.
5. README: masalah (dengan sumber), fitur, teknologi, cara menjalankan lokal,
   akun demo, struktur monorepo, bagian kode yang dibantu AI, batasan &
   hal yang belum divalidasi.
```

---

## Bonus — Prompt untuk alat desain (v0 / Google Stitch / Figma Make)

Untuk B dan C kalau mau mockup cepat sebelum coding. Hasilnya **dijadikan inspirasi, lalu dibangun ulang sendiri** (template dilarang).

```
Design a mobile-first web app (360px) called "Narik Waras" — a rest and
shift planner that helps Indonesian motorcycle ride-hailing drivers check
fatigue and stress before riding and plan when to work, rest, and go home.
Tagline: "Know When to Stop." UI language: casual Bahasa Indonesia.

Style: warm editorial minimalism with Apple-like clarity. Deep green
(#123B2E) header with subtle grainy gradient, warm cream (#F4EFE6) cards,
one amber accent (#F5B83D). Bold grotesk headlines (Plus Jakarta Sans),
24px rounded cards, generous whitespace, pill buttons with arrow icon,
textured flat illustration of a friendly companion character whose
expression changes (fresh, tired, sleepy, wants to go home).
Status colors green/yellow/red are used ONLY for the fatigue index and
always paired with text. Stress section uses a calm blue.

Usability: text contrast >= 4.5:1, touch targets >= 48px, icons always
labeled, one primary action per screen, high contrast for outdoor use.

Screens: Home (today's status, risky hours, one big action button),
Fatigue check (sleepiness face scale, reaction test with small eye-openness
meter), Riding screen ("Narik Waras stays quiet while you ride" + timer),
End-of-day summary, Tomorrow's schedule timeline, Stress care (stress radar,
2-minute problem solving, breathing).
```

---

## Hal teknis yang perlu dicek (sebelum tahap terkait)

1. **Vercel Cron di paket Hobby.** Setahuku, paket gratis Vercel hanya mengizinkan cron **sekali sehari**. Kalau benar, cron Vercel tidak cukup untuk peringatan 3,5 jam / 4 jam yang perlu dicek tiap beberapa menit. **Cek di dokumentasi Vercel.** Alternatif: Supabase `pg_cron` + `pg_net` memanggil `/api/cron/alerts` tiap 5 menit (cek juga ketersediaannya di paket gratis Supabase), atau layanan cron eksternal gratis.
2. **Web Speech API tidak selalu memproses di perangkat.** Dokumen menulis suara diubah ke teks "di browser". Setahuku, di Chrome audionya biasanya dikirim ke server Google untuk dikenali. Fitur ini juga tidak didukung di semua browser (misalnya Firefox). **Cek dokumentasinya**, lalu sebutkan di kebijakan privasi kalau audio dikirim ke Google.
3. **"UI kit jadi" vs library.** Dokumen melarang UI kit jadi. Prompt di atas melarang shadcn/ui, DaisyUI, dan sejenisnya agar aman. Library non-UI seperti Recharts, web-push, dan MediaPipe tetap dipakai. Kalau tim ragu, tanyakan ke narahubung panitia.
4. **Nomor Healing119 (119 ext 8)** dan teks resmi PSS-4, PHQ-4, dan KSS versi Indonesia masih harus diverifikasi. Ini sudah tercatat di dokumen bagian 18.
