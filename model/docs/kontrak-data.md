# Kontrak Data A ↔ C ↔ B — DRAF untuk disepakati

Ditulis A, 10 Des 2026. Sumber kebenaran tipe: `packages/shared/src/types.ts`. Dokumen ini ringkasannya untuk C (backend) dan B (frontend). **Belum final** — ubah bersama, lalu A menyesuaikan mapper.

## Prinsip (dari NARIK-WARAS-FINAL.md bag. 9)
- Hanya angka & pilihan. **Tidak** menyimpan: gambar wajah, rekaman suara, GPS, data penumpang, **pendapatan**, riwayat chat Kawan Waras (itu di perangkat).
- Semua tabel berisi data pengguna → **RLS** (`user_id = auth.uid()`). Uji: pengguna A tidak bisa membaca data B.
- Waktu `timestamptz` (ISO di TS). Tanggal lokal `date` (`YYYY-MM-DD`).
- TS camelCase ↔ Postgres snake_case, pemetaan 1:1.

## Tabel yang dibutuhkan logika A
| Tabel | Tipe TS | Diisi oleh | Dipakai A untuk |
|---|---|---|---|
| `driver_settings` | `DriverSettings` | Onboarding, Profil | batas jam, jam mulai, jam sepi, kronotipe |
| `shifts` | `Shift` | tombol Mulai/Selesai, Kawan Waras | jam kerja, jam biasanya, hari tanpa libur, perkiraan tidur |
| `breaks` | `Break` | tombol Jeda/Lanjut, "tadi istirahat berapa menit?", Kawan Waras | jam kerja bersih, KSS saat istirahat |
| `block_logs` | `BlockLogRow` | rentang order saat Jeda, Kawan Waras | usulan jam sepi |
| `checkins` | `Checkin` | Cek Waras pagi | tidur semalam, KSS (kalibrasi jadwal), suasana hati & pemicu (Pikiran) |
| `pvt_results` | `PvtResultRow` | Tes Reaksi | Tenaga, garis dasar per perangkat |
| `eye_metrics` | `EyeMetricsRow` | Cek Mata | Skor Lelah Mata, garis dasar |
| `plans` | `PlanRow` | job jadwal / pengemudi menggeser | Jadwal Besok & Minggu |
| `pikiran_predictions` | `PikiranPredictionRow` | job malam (C memanggil `pikiranSummary`) | kartu Prediksi Pikiran, riwayat, evaluasi uji coba |
| `phq4_results` | `Phq4ResultRow` | Lega → Cek pikiran 1 menit | `shouldOfferPhq4` (jeda ≥ 14 hari), riwayat. **Data kesehatan sensitif** |
| `notification_log` | `NotificationLogRow` | job Web Push (C) | `dueNotifications` → `sentToday` (tiap jenis sekali/hari) |
| `coping_choices` | `CopingChoiceRow` | Atasi 2 Menit | pertanyaan "membantu?" besok pagi, evaluasi konten |

**Tenaga tidak disimpan**: dihitung `assessTenaga` dari `checkins` + `pvt_results` + `eye_metrics` hari itu (satu sumber kebenaran).

Kalibrasi mata (`EyeCalibration`) disimpan **di perangkat** (localStorage), karena berlaku per kamera/HP.

## Alur & fungsi yang dipanggil
| Kapan | Siapa | Panggil | Simpan |
|---|---|---|---|
| Cek Waras dibuka | B | `estimateSleep(lastShift.endedAt, now)` → tanya "Semalam tidur 22.30–05.30, benar?" | `checkins.sleep_start/end`, `sleep_source` |
| Cek Waras selesai | B → API C | — | `checkins` (+ `pvt_results`, `eye_metrics` bila tes jalan) |
| Setelah Cek Waras (jadwal hari ini) | C (API) atau B | `toPlanInput({ date: hariIni, settings, checkins, shifts, breaks, pikiran })` → `buildPlan` | `plans` via `planToRow(plan, { source: "auto" })` |
| Malam / setelah Selesai (jadwal besok) | C (job malam) | `dailyRecordsFrom(28 hari)` → `pikiranSummary` → `toPlanInput({ date: besok, … })` → `buildPlan` | `pikiran_predictions`, `plans` |
| Pengemudi menggeser jadwal | B | `validate(blocks)` dari `usePlan`; hanya simpan bila **tidak ada pelanggaran** | `plans` (`source: "edited"`) |
| Beranda / Cek Waras selesai | B | `assessTenaga({ kss, sleepHours, pvt: compareToBaseline(...).status, eye: { ...eyeMetrics, baseline: compareEyeToBaseline(...).status } })`, `pikiranSummary(dailyRecordsFrom(...))` | — (dihitung) |
| Pikiran merah | B | `shouldOfferPhq4({ pikiranToday, lastTakenDate, today, crisisActive })` → tampilkan PHQ-4 → `scorePhq4` | `phq4_results` |
| Tiap ±5 menit (cron) | C | `dueNotifications(state, now)`; `state.sentToday` dari `notification_log` hari ini | kirim Web Push, lalu `notification_log` |
| Tab Minggu | B/C | `weeklySummary(records)`, `bodyMindInsights(records)` | — (dihitung) |
| Konfirmasi jam sepi mingguan | B | `suggestQuietHourChanges(settings.quietHours, blockLogsToModel(rows))` | `driver_settings.quiet_hours` (hanya bila pengemudi setuju) |

## Query yang perlu disediakan C (ber-RLS)
- `settings`: 1 baris milik pengguna.
- `checkins` **28 hari terakhir**: Prediksi Pikiran butuh ≥14 hari berlabel; model kewaspadaan cukup ≥2 malam terakhir.
- `shifts` + `breaks` **28 hari terakhir**: jam biasanya (14 hari), hari tanpa libur, dan riwayat harian Prediksi Pikiran.
- `block_logs` **28 hari terakhir** (untuk usulan jam sepi).
- Kawan Waras: C mengimplementasikan `KawanWarasStore` (`packages/kawan-waras/src/types.ts`) di atas query yang sama: `daySummary`, `weekSummary`, `plan`, `pikiran`, `quietHours`, dan `apply(aksi)` untuk 6 aksi tulis yang sudah dikonfirmasi pengguna (narik, istirahat, order, jam sepi, libur, suasana hati/pemicu).

## Pertanyaan terbuka untuk disepakati
1. `quiet_hours`: kolom `int[]` di `driver_settings` atau tabel terpisah? (A tidak masalah; mapper menerima `number[]`.)
2. Jadwal "hari ini" dihitung di server (API) atau di perangkat (hook `usePlan`)? Saran A: **perangkat** untuk tampilan instan, **server** untuk job malam & notifikasi jam tidur.
3. Satu `checkins` per hari: kalau Cek Waras diulang, timpa atau tambah baris? Saran A: timpa (ambil yang terakhir).
4. Zona waktu: semua pengguna WIB? Kalau tidak, simpan `tz` di `driver_settings` (logika A memakai jam lokal perangkat).
