# Kontrak data Narik Waras untuk integrasi model

Kontrak ini menetapkan pemetaan skema Supabase ke tipe bersama PR #9. Terapkan migrasi Profil, Komunitas, dan langganan Push terlebih dahulu, lalu `20261217000000_model_data_contract.sql` dan `20261217010000_store_model_phq4_outcome.sql` secara berurutan.

## Baca dan simpan

| Tipe PR #9 | Baca | Simpan dan pemetaan |
| --- | --- | --- |
| `DriverSettings` | `model_driver_settings` | Simpan ke `driver_settings` dan `quiet_hours`. `apps` berasal dari `ride_apps`, `dailyLimitHours` dari `daily_limit_minutes / 60`, dan `usualStartHour` dari `departure_time` sebagai jam desimal. `usual_start_hour` bisa kosong. Isi dari pilihan pengemudi sebelum membuat jadwal. |
| `Shift`, `Break` | `shifts`, `breaks` | Timer tetap menggunakan `transition_shift`. Sumber jam selesai diisi `button` ketika timer menutup sesi. `ended_at_source` pada catatan lama bisa kosong. `breaks.kss` opsional dan `source` bawaan `button`. |
| `BlockLogRow` | `block_logs` | Akses mengikuti pemilik `shift_id`. Simpan blok jam serta rentang atau jumlah order. Isi `source` dengan `jeda` atau `chat`. |
| `Checkin` | `model_checkins` | Tetap upsert ke `checkins` dengan konflik `(user_id, checkin_date)`. `at` memakai waktu catatan terakhir (`health_consent_at`), `kss` berasal dari skala 2, `yesterday` dari `previous_day_load`. Jika jam tidur tersedia, isi `sleep_start`, `sleep_end`, dan `sleep_source` bersama. |
| `PvtResultRow` | `model_pvt_results` | Hasil model masuk ke `pvt_results` dengan kolom ringkasan baru seperti `device_kind`, `started_at`, dan `median_rt_ms`. Jika `checkin_date` tidak dikirim, tanggal diturunkan dari `started_at` dalam WIB. `checkin_id` opsional. Gunakan `id` yang sama untuk retry satu sesi. |
| `EyeMetricsRow` | `eye_metrics` | Simpan metrik dan hasil penilaian, termasuk `menyayu_ms`. `checkin_id` opsional dan harus milik pengemudi yang sama. Kalibrasi kamera ada di perangkat. |
| `PlanRow` | `plans` | Server menyimpan satu baris per `(user_id, date)`. `blocks` berbentuk JSON array keluaran `planToRow`. Panggil `validatePlan` sebelum menyimpan edit. Job yang membuat jadwal otomatis harus mempertahankan baris `source = 'edited'`, termasuk saat job diulang. |
| `PikiranPredictionRow` | `pikiran_predictions` | Server menyimpan satu baris per `(user_id, for_date)`. Metode `model` membawa `probability` dan metode `aturan` menyimpan `NULL`. |
| `Phq4ResultRow` | `phq4_results` | Teruskan kedua skor dan `outcome` dari `scorePhq4` ke `record_phq4(gad2, phq2, outcome)`. `taken_at` berasal dari `screenings.recorded_at`. Catatan lama dan panggilan dua argumen memiliki `outcome = NULL`. Jawaban per butir diproses di perangkat. RPC tetap menerapkan persetujuan kesehatan dan jeda 14 hari. |
| `NotificationLogRow` | `notification_log` | Server mencatat satu notifikasi per `(user_id, date, type)`. Keunikan catatan menjaga satu entri per jenis per hari. Job pengiriman perlu menangani retry pengiriman push sebagai operasi terpisah. |
| `CopingChoiceRow` | `coping_choices` | Simpan pilihan langkah dan isi `helpful` ketika pengemudi menjawab pertanyaan susulan. |

Konversi nama `snake_case` ke `camelCase` di batas integrasi. Isi dalam `plans.blocks` mengikuti bentuk `PlanBlock` dari model, dengan `start` dan `end` berupa ISO 8601. Gunakan rentang WIB untuk tanggal harian dan pengambilan 28 hari riwayat. Saat memanggil mapper tanggal lokal dari pekerjaan server, pastikan waktu lokal proses yang memanggil model mengikuti `Asia/Jakarta`.

## Keputusan untuk data lama

- **Jam sepi.** `quiet_hours` menyimpan satu rentang dari Profil atau satu array jam `0–23` dari alur konfirmasi model. Untuk memperbarui daftar diskret, tulis `hours` dan kosongkan kedua kolom jam rentang. View mengurutkan dan mendeduplikasi daftar. Untuk rentang, sebuah jam masuk bila awal jam berada dalam rentang, termasuk rentang yang melewati tengah malam.
- **Satu Cek Waras per hari.** Isian ulang hari yang sama memperbarui baris yang sama. KSS dari skala 1–5 tetap tersedia di tabel asal, tetapi `model_checkins.kss` berisi `NULL` untuk baris lama. Lewati KSS yang kosong saat kalibrasi. Durasi tidur lama tetap ada di `sleep_hours`. Gunakan nilai itu untuk riwayat durasi dan gunakan pasangan waktu tidur jika memang tercatat. Pemicu gabungan `keuangan_keluarga` tetap ada di tabel asal. View tidak mengubahnya menjadi `utang` atau `keluarga` karena pilihan lama memuat kedua kategori.
- **Hasil Tes Reaksi lama.** Penyimpanan versi lama tetap upsert per `(user_id, checkin_date, device_type)`. Hasilnya tetap tersedia untuk tampilan lama. Garis dasar model membaca view hasil baru per `device_kind` agar data `pointer` lama tidak dianggap sebagai hasil `mouse`, `pen`, atau `keyboard`.
- **Jadwal hari ini dan besok.** Halaman Jadwal Waras memanggil model A melalui aksi server saat pengemudi meminta jadwal atau menggeser waktu. Job malam memakai alur hitung yang sama untuk jadwal besok. RPC `save_jadwal_waras` menyimpan rencana dan prediksi dalam satu transaksi, menjaga jadwal yang sudah diedit, dan memeriksa revisi saat menerima edit baru. Penghitungan tanggal dan jam memakai WIB secara eksplisit.

## Akses dan verifikasi

View dibaca dengan izin pemanggil. Data akun mengikuti RLS dan relasi pengguna. Rencana, prediksi, dan log notifikasi hanya bisa ditulis oleh proses server tepercaya. Penyimpanan hasil Cek Mata, Tes Reaksi model, prediksi, dan pilihan Atasi 2 Menit memerlukan persetujuan kesehatan aktif. Persetujuan kamera tetap diperiksa pada alur yang membuka atau menggunakan kamera. Skema menyimpan metrik numerik Cek Mata, tanpa kolom untuk gambar atau kalibrasi perangkat.

Setelah menerapkan migrasi di database uji yang dapat dibuang, jalankan `psql -v ON_ERROR_STOP=1 -f supabase/tests/model_data_contract.sql` dengan koneksi admin ke database tersebut. Skrip menyiapkan dua akun uji, melakukan rollback, lalu menampilkan `PASS` jika dijalankan seluruhnya tanpa error.
