# Narik Waras — Privasi, Persetujuan & Kepatuhan (Tindak Lanjut)

Ditulis 4 Desember 2026. Tindak lanjut bagian 14b `NARIK-WARAS-PROJECT.md`. **Bukan nasihat hukum resmi**; draf untuk lomba, perlu ditinjau ulang sebelum dipakai pengguna sungguhan.

---

> **KEPUTUSAN 6 Des 2026 — Foto Narik DIHAPUS (tanpa tangkapan layar).** Alasan: tangkapan layar sulit dikumpulkan, berisiko memuat data penumpang, dan merepotkan pengemudi yang lelah. Penggantinya:
> - **Jam kerja**: tombol Mulai/Jeda/Selesai + konfirmasi jam saat Selesai ("Tadi mulai 06.00, selesai 19.30, benar?"); lupa tombol → ditanya saat Selesai atau di Cek Waras besok pagi.
> - **Ramai/Biasa/Sepi**: 1 ketukan saat Jeda/Selesai → membentuk **jam ramai pribadi** (pengganti "jam emas" berbasis pendapatan).
> - **Pendapatan (opsional)**: pilih rentang (<100rb, 100–150rb, 150–200rb, >200rb) atau bicara 5 detik → AI mengubah suara jadi angka.
> - Jadwal Waras disusun dari zona rawan kantuk + aturan istirahat/tidur + jam ramai pribadi. Kalimat kerugian rupiah per jam tidak dipakai lagi; ganti "jam itu biasanya sepi buatmu".
> - Fitur Samarkan dan pipeline pembacaan gambar tidak diperlukan. Riset lapangan cukup wawancara + uji coba aplikasi.
> Bagian dokumen di bawah yang masih menyebut Foto Narik/tangkapan layar/jam emas berbasis pendapatan dianggap **usang** dan mengikuti keputusan ini.

## 1. Fitur **Samarkan** & aturan ekstraksi (wajib MVP)

### 1.1 Masalah
Tangkapan layar riwayat pesanan bisa memuat **nama, foto, nomor, atau alamat penumpang/penerima** (data pribadi orang lain). Kita hanya butuh: aplikasi, tanggal, jam per order, nominal, total.

### 1.2 Alur di Foto Narik
1. Pengemudi memilih gambar.
2. **Layar Samarkan** (di browser, sebelum unggah): pengemudi menggeser kotak hitam ke bagian nama/alamat, atau memotong gambar. Tombol "Samarkan otomatis" (setelah MVP: OCR di perangkat untuk menebak teks nama/alamat).
3. Gambar yang sudah disamarkan baru dikirim ke server.
4. AI mengekstrak **hanya** kolom yang diizinkan (skema di bawah).
5. Gambar dihapus segera setelah ekstraksi; tidak disimpan di storage.
6. Pengemudi memeriksa angka.

### 1.3 Skema keluaran yang diizinkan (tidak ada kolom data pribadi)
```json
{
  "app": "gojek | grab | maxim | shopee | indrive | lainnya",
  "date": "YYYY-MM-DD",
  "orders": [ { "time": "HH:MM", "amount_idr": 0, "type": "ride | food | parcel | other" } ],
  "daily_total_idr": 0,
  "confidence": "high | medium | low"
}
```

### 1.4 Aturan untuk model AI (bagian dari prompt sistem)
- Ekstrak hanya: aplikasi, tanggal, jam order, nominal, jenis order, total.
- **Jangan** menyalin nama orang, nomor telepon, alamat, plat nomor, foto, atau pesan chat, walaupun terlihat di gambar.
- Kalau gambar bukan ringkasan/riwayat pesanan, kembalikan error, jangan menebak.
- Kalau angka tidak terbaca, beri `confidence: low`, jangan mengarang.

### 1.5 Pengecekan di server
- Validasi skema: kolom di luar skema dibuang.
- Penyaring sederhana: tolak teks yang mirip nomor telepon/alamat di kolom mana pun.
- Log tidak menyimpan isi gambar atau teks mentah dari model.

---

## 2. Draf Kebijakan Privasi (halaman publik)

> **Kebijakan Privasi Narik Waras** (draf, versi lomba)
>
> **Siapa kami.** Narik Waras adalah karya tim [nama tim] untuk TECHCOMFEST 2027. Kami adalah pengendali data untuk data yang kamu masukkan ke aplikasi ini.
>
> **Data yang kami kumpulkan**
> - Akun: email/nama panggilan, kota/kelurahan.
> - Kerja: jam mulai, istirahat, selesai narik; pendapatan per order dan jamnya dari tangkapan layar yang kamu unggah; perkiraan BBM.
> - Kondisi: skala kantuk, jam tidur, stres, hasil Tes Reaksi (angka waktu reaksi), hasil Cek Mata (angka seperti persentase mata tertutup), pemicu stres, catatan suara (opsional), skrining PHQ-4 bulanan. Sebagian data ini adalah **data kesehatan**.
>
> **Yang tidak kami kumpulkan**
> - Gambar atau video wajahmu. Cek Mata berjalan di HP/laptopmu; tidak ada gambar yang disimpan atau dikirim.
> - Nama/alamat/nomor penumpang. Gambar riwayat pesanan disamarkan olehmu, dibaca angkanya saja, lalu dihapus.
> - Lokasi GPS terus-menerus.
> - Akun atau kata sandi aplikasi ojolmu.
>
> **Untuk apa**: menghitung pendapatan bersih per jam, memeriksa kondisi lelah sebelum berkendara, menyusun jadwal kerja–istirahat, membantu mengelola stres, dan (jika kamu bergabung dengan komunitas) menampilkan **data gabungan anonim** ke pengurus. Kami tidak menjual data dan tidak membagikannya ke aplikator ojol.
>
> **Pihak lain yang memproses**: penyedia hosting & database (Vercel, Supabase), penyedia AI untuk membaca angka dari tangkapan layar dan menyusun teks (Google Gemini API). Kami hanya mengirim gambar yang sudah disamarkan dan teks tanpa identitas; pada paket gratis, data yang dikirim dapat dipakai penyedia untuk mengembangkan produknya, data cuaca BMKG (tanpa data pribadi).
>
> **Hakmu**: melihat, memperbaiki, mengunduh, dan **menghapus akun beserta semua datanya** kapan saja dari menu Profil & Privasi; menarik persetujuan untuk fitur tertentu (misalnya kamera atau komunitas).
>
> **Keamanan**: data per pengguna dibatasi dengan aturan akses database; data dienkripsi saat dikirim. Jika terjadi kebocoran data, kami memberi tahu kamu secara tertulis paling lambat 3×24 jam sesuai UU PDP.
>
> **Bukan layanan medis**: Narik Waras adalah alat kesejahteraan, bukan alat diagnosis atau pengobatan. Dalam keadaan darurat atau krisis, hubungi Healing119 (119 ext 8) atau layanan darurat.
>
> **Kontak**: [email tim].

---

## 3. Teks persetujuan di onboarding (berlapis)

**Layar 1 — Ringkas**
> Narik Waras membantu kamu tahu kapan narik, istirahat, dan pulang. Untuk itu kami menyimpan jam kerja, pendapatan dari tangkapan layar, dan kondisi lelah/stres kamu. Data kamu tidak dijual dan tidak dibagikan ke aplikator. [Baca kebijakan lengkap]

**Layar 2 — Pilihan (centang terpisah, tidak dicentang otomatis)**
- ☐ **Wajib**: Saya setuju data kerja saya (jam narik, pendapatan) disimpan untuk menyusun jadwal.
- ☐ **Data kesehatan**: Saya setuju skala kantuk, tidur, stres, dan skrining PHQ-4 disimpan. *(Tanpa ini, fitur Cek Waras, Jadwal Waras, dan Lega terbatas.)*
- ☐ **Kamera**: Saya mengizinkan kamera dipakai saat Cek Mata. Gambar tidak disimpan dan tidak dikirim; hanya angka.
- ☐ **Komunitas** (opsional): Data saya boleh masuk **data gabungan anonim** kelompok (ditampilkan hanya jika ≥10 anggota).

**Layar 3 — Pengingat**
> Narik Waras diam saat kamu berkendara. Jangan memakai HP di jalan.

---

## 4. Lembar persetujuan uji lapangan (untuk 10 pengemudi)

> **Persetujuan Ikut Uji Coba Narik Waras**
>
> Kami tim mahasiswa [kampus] sedang membuat aplikasi untuk membantu pengemudi ojol mengatur jam kerja dan istirahat. Kami meminta bantuan Bapak/Ibu selama **7–14 hari**:
> 1. Mengirim tangkapan layar ringkasan & riwayat pesanan setiap hari (**samarkan nama/alamat penumpang** sebelum dikirim).
> 2. Mencatat jam mulai & selesai narik.
> 3. Menjawab 3 pertanyaan singkat setiap pagi (kantuk, tidur, stres).
> 4. Wawancara ±15 menit.
>
> **Jaminan kami**: identitas Bapak/Ibu tidak akan ditampilkan; data hanya dipakai untuk lomba dan dianalisis dalam bentuk gabungan; Bapak/Ibu boleh berhenti kapan saja tanpa alasan; **jangan pernah mengisi saat sedang berkendara**.
>
> Tanda terima kasih: [misalnya pulsa Rp___] (jika ada).
>
> Nama/inisial: ______ · Tanggal: ______ · Setuju: ☐ Ya

---

## 5. Daftar cek video & materi publik
- [ ] Logo Gojek/Grab/Maxim/Shopee disamarkan; nama aplikasi hanya sebagai teks.
- [ ] Semua tangkapan layar aplikasi ojol: nama, foto, nomor, alamat penumpang disamarkan.
- [ ] Wajah pengemudi uji hanya tampil dengan izin tertulis; selebihnya pakai pemeran/tim.
- [ ] Angka ilustrasi diberi label "contoh"; angka uji disertai ukuran sampel.
- [ ] Tidak ada adegan memakai HP saat berkendara.
- [ ] Tidak ada promosi produk/merek.

---

## 6. Penilaian dampak sederhana (untuk dilampirkan di README)
UU PDP Pasal 34 mewajibkan penilaian dampak jika pemrosesan berisiko tinggi; rinciannya didelegasikan ke aturan pelaksana [berita/pihak-3]. Karena kita memproses data kesehatan, dibuat penilaian ringkas:

| Risiko | Kemungkinan | Dampak | Pengendalian |
|---|---|---|---|
| Data kesehatan bocor | Rendah | Tinggi | RLS per pengguna, enkripsi saat transit, data minimum, hapus akun |
| Data penumpang ikut terunggah | Sedang | Sedang | Samarkan sebelum unggah, skema tanpa kolom pribadi, gambar dihapus |
| Data dipakai untuk menilai pengemudi oleh pihak lain | Rendah | Tinggi | Tidak ada integrasi aplikator; komunitas hanya agregat ≥10 |
| Saran AI keliru (jadwal/kantuk) | Sedang | Sedang | Batas keras keselamatan; disebut perkiraan; keputusan tetap di pengemudi |
| Pengguna dalam krisis mental | Rendah | Tinggi | Protokol krisis Lega → Healing119 & kontak darurat |

---

## 7. Lisensi instrumen
| Instrumen | Status |
|---|---|
| PHQ-4 (gabungan PHQ-2 + GAD-2) | Pemilik hak cipta PHQ menyatakan **tidak perlu izin** untuk mereproduksi, menerjemahkan, menampilkan, atau mendistribusikan; repositori resmi: phqscreeners.com [pihak-3]. Status PHQ-4 secara khusus diasumsikan sama [perlu cek di repositori resmi] |
| Karolinska Sleepiness Scale | **Belum ditemukan** ketentuan izinnya [gap]. Tindakan: cantumkan sitasi Åkerstedt & Gillberg (1990); cek ketentuan sebelum dipakai di luar lomba |
| MediaPipe | Apache 2.0 |
| Data cuaca BMKG | Cantumkan "Sumber: BMKG" [cek syarat pemakaian] |

---

## Sumber
- UU PDP Pasal 34 & 46: https://pasal.id/peraturan/uu/uu-no-27-tahun-2022/pasal-46 · https://www.hukumonline.com/berita/a/privasi-data-dan-penilaian-risiko-lt667e343f735a3 · https://www.hukumonline.com/berita/a/memahami-data-protection-impact-assessments-dalam-perlindungan-data-pribadi-lt667615ca09b2e/ · https://www.hukumonline.com/klinik/a/kewajiban-penting-dalam-uu-pdp-dan-sanksinya-jika-melanggar-lt633abd26570aa
- Lisensi PHQ: https://cdn.jsdelivr.net/npm/psytools@0.6.3/SOURCES.md · https://www.hhs.nd.gov/sites/www/files/documents/BH/BHC/PHQ-9-and-GAD-7.pdf
