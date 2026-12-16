# Audit nilai [asumsi] — 11 Des 2026

Aturan tim: **setiap ambang wajib punya sumber**. Fitur baru hari ini (Indikator Tenaga, PHQ-4, Peringatan Waras, ringkasan pekan & wawasan) sudah bersumber penuh — lihat `sumber-ambang.md`. Dokumen ini mendaftar nilai **lama** yang masih bertanda [asumsi] (80 tempat di kode) dan usulan penyelesaiannya.

Kelompok:
- **A — memengaruhi penilaian kesehatan/keselamatan** → wajib bersumber, atau diganti cara yang tidak butuh angka karangan.
- **B — parameter teknis/rekayasa** (mis. lama tunggu, margin layar, penghalusan sinyal) → bukan klaim kesehatan; cukup dijelaskan sebagai keputusan teknis + diuji. Tidak dipakai sebagai klaim ke juri.

Usulan:
- **S** = cari sumber ilmiah/resmi (kandidat disebut; **belum dicek**, wajib dibaca dulu sebelum dipakai)
- **G** = ganti dengan perbandingan ke garis dasar pribadi + statistik baku (tanpa angka tetap)
- **P** = nyatakan terang-terangan sebagai keputusan produk
- **U** = ukur dari uji coba tim/pengemudi lalu laporkan angkanya (bukan tebakan, tapi butuh data)

## Sudah diperbaiki hari ini
| Lokasi | Dulu | Sekarang | Sumber |
|---|---|---|---|
| `pvt.ts` COMPARE_DEFAULTS | z 1 / 2 [asumsi] | z 1,645 / 1,96 | normal90 / normal95 |
| `eyes.ts` compareEyeToBaseline | z 1 / 2 [asumsi] | z 1,645 / 1,96 | normal90 / normal95 |
| `pvt.ts` sd minimum lapse | 1 [asumsi] | 1 = resolusi hitungan (bukan tebakan) | — |
| Notifikasi maks 3/5 per hari (dokumen) | angka [asumsi] | muncul sendiri dari "tiap jenis sekali sehari" | fitz2019, produk |
| PHQ-4 muncul "suasana hati ≥4 tiga hari" (dokumen) | [asumsi] | saat Pikiran merah + jeda ≥ 14 hari | kroenke2003, produk |
| PHQ-4 kategori total 0–2/3–5/6–8/9–12 (dokumen) | dikutip sekunder | **tidak dipakai**; subskala ≥ 3 | kroenke2003, plummer2016 |
| "Menguap" sebagai tanda lelah di Tenaga | — | **tidak dipakai** (belum ada sumber dibaca) | — |
| `pikiran.ts` faktor aturan (narik rata-rata 3 hari > 9 jam, tidur < 6 jam, hari ke-6 tanpa libur) | [asumsi] | > 8 jam/hari · ≥ 55 jam/7 hari · tidur < 7 jam · ≥ 7 hari tanpa libur | uuLlaj90, virtanen2018, watson2015, konjarski2018, uuNaker79 |
| `pikiran.ts` poin & tingkat aturan (2/1 poin, ≥3/≥2) | [asumsi] | tinggi = pikiran berat hari ini + ≥ 1 faktor lain; sedang = ≥ 1 faktor | **keputusan produk** (dinyatakan) + bagnara2025 |
| `pikiran.ts` PROBABILITY_LEVELS 0,5 / 0,3 | [asumsi] | tinggi ≥ 0,5; sedang = di atas rata-rata pribadi | logistik |
| `pikiran.ts` MIN_TRAINING 14 hari / 3 / 3 | [asumsi] | dihapus → model dipakai bila batas bawah 95% AUC validasi silang > 0,5 | hanley1982 |
| `pikiran.ts` faktor penjelasan > 0,1 | [asumsi] | kontribusi > 0 (mendorong ke berat), tampil 2 teratas | logistik, produk |
| `eyes.ts` closedThreshold 0,8 | [asumsi] | tetap 0,8 = PERCLOS P80 (≥ 80% tertutup terhadap kalibrasi pribadi) | perclosP80 |
| `eyes.ts` terpejam lama ≥ 2 dtk | [asumsi] | episode > Q3 + 3·IQR episode terpejam di sesi yang sama (IQR minimum = jarak antar-frame) | tukey1977, alvaro2016 |
| `eyes.ts` kedipan panjang ≥ 500 ms | [asumsi] | hanya informasi; yang dinilai rata-rata durasi kedip vs garis dasar | ingre2006, schleicher2008 |
| `eyes.ts` droopyMin 0,18 (n = 1) | [disetel] | hanya metrik informasi; mata sayu dinilai dari rata-rata ketertutupan vs garis dasar | — |
| `eyes.ts` DROOPY_VS_CALIBRATION 0,25/0,4 & bobot skor 25/50 | [asumsi] | **dihapus**; tingkat = status garis dasar (interval prediksi-t) + episode terpejam panjang | prediksiT |
| `eyes.ts` / `pvt.ts` minimal 3 sesi garis dasar & z tetap | [asumsi] | minimal 2 (syarat simpangan baku) + ambang interval prediksi-t yang melebar sendiri | prediksiT |
| `pvt.ts` sd minimum 5% rata-rata | [asumsi] | sd minimum = 1 frame layar 60 Hz (16,7 ms), resolusi pengukuran | teknis |
| menguap & terangguk ikut menentukan tingkat / Tenaga | [asumsi] | **hanya informasi** (ambang deteksi belum bersumber; anderson2023: "head dropping down" tidak memprediksi kejadian berat) | anderson2023 |

## Kelompok A — perlu diselesaikan
**Semua selesai per 11 Des** (lihat tabel "Sudah diperbaiki" & "Keputusan produk" di bawah).
| # | Lokasi | Nilai | Dipakai untuk | Usulan |
|---|---|---|---|---|

## Kelompok B — teknis (bukan klaim kesehatan)
`pvt.ts` batas tanpa respons, lama umpan balik, margin & jarak titik acak · `eyes.ts` batas sudut kepala & kecerahan (penolak frame), minimal sampel/fps/jendela penghalusan, celah data · `gemini.ts` temperature, lama melewati model · `scheduler.ts` jarak geser & penalti. → Didokumentasikan sebagai pilihan rekayasa, diuji lewat unit test & uji coba; tidak dikutip sebagai angka ilmiah.

## Prioritas yang disarankan
1. ~~A1–A9 Cek Mata & garis dasar~~ — **selesai 11 Des**. Keterbatasan yang tersisa: tanpa garis dasar mata sayu belum bisa dinilai; bila garis dasar terbentuk saat sudah lelah, perbandingan bisa menutupi (mitigasi produk: minta 2–7 Cek Mata pertama saat segar).
2. ~~A10–A13 Prediksi Pikiran~~ — **selesai 11 Des**. Sisa teknis: kekuatan L2 & iterasi pelatihan (kelompok B).
3. **A14–A17** dinyatakan sebagai keputusan produk di dokumen final.

## Kelompok B tambahan (11 Des)
Detektor menguap (skor mulut ≥ 0,5 selama ≥ 1,5 dtk) & terangguk (≥ 12°, kembali ≤ 2 dtk), detektor kedipan (batas teknis 2 dtk), batas bawah sd mata (PERCLOS 0,02 · ketertutupan 0,05 · kedip 30 ms) → parameter rekayasa, tidak lagi menentukan tingkat lelah.

## Keputusan desain baru (11 Des) — dinyatakan, bukan klaim ilmiah
| Lokasi | Nilai | Alasan | Bukti yang ada |
|---|---|---|---|
| `eyes.ts` MENYAYU.windowMs | 5 dtk | kedipan tidak terbaca sayu; 20 dtk sayu = beberapa jendela | CSV berlabel user |
| `eyes.ts` MENYAYU.minRun | 3 jendela (15 dtk) | mata sayu = keadaan bertahan; menekan peringatan palsu | simulasi: palsu 1–6%, terdeteksi 55–62% |
| `stats.ts` pembanding = separuh jendela paling terbuka | — | Tukey biasa gagal bila bagian menyimpang > 25% | — |

## Diselesaikan 11 Des (sisa A14–A20)
| Lokasi | Dulu | Sekarang | Dasar |
|---|---|---|---|
| `quiet-hours.ts` min 3 catatan & 2/3 konsisten | [asumsi] | proporsi "banyak"/"sedikit" di jam itu beda bermakna dari jam lain (Fisher dua sisi, Bonferroni per jumlah jam) | fisher, bonferroni |
| `alertness.ts` geseran KSS maks +3 | [asumsi] | tanpa batas atas buatan (skala KSS ≤ 9), tetap ≥ 0 | vanDongen2003 |
| `scheduler.ts` tidur semalam diasumsikan 8 jam | [asumsi] | median tidur pribadi (`usualSleepHours`), bila belum ada 7 jam | watson2015 |
| `scheduler.ts` tidur ideal 8 jam | [asumsi] | titik tengah rekomendasi 7–9 jam (memilih titik tengah = produk) | hirshkowitz2015 |

## Keputusan produk yang dinyatakan (bukan klaim ilmiah)
| Lokasi | Nilai | Catatan |
|---|---|---|
| `alertness.ts` waktu paruh geseran KSS pagi | 4 jam | tidak ditemukan studi lamanya laporan KSS pagi berlaku |
| `scheduler.ts` keringanan Pikiran berat | −1 jam, istirahat 60 mnt, rentang ≤ 3 jam | tidak ada studi "dosis" keringanan |
| `scheduler.ts` persiapan tidur, posisi istirahat (minKssGain 0,3, bobot, bonus jam sepi, penalti, geser ±1 jam, rentang min 2 jam) | — | preferensi penyusunan; keselamatan dijaga batas keras bersumber |
| `shared/mappers.ts` tidur 2–16 jam wajar; jam biasa min 3 hari | — | validasi isian |
| `kawan-waras` koreksi maks 7 hari; batas pesan per hari | — | kebijakan aplikasi |

## Kelompok B — parameter teknis
33 parameter detektor/penyaring di `eyes.ts`, `pvt.ts`, hooks kini berlabel `[teknis]` (tidak menentukan penilaian kesehatan; diuji lewat unit test & uji tim). Tidak ada lagi tag `[asumsi]` di kode.
