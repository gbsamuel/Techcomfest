# Narik Waras

Narik Waras adalah aplikasi web yang sedang dikembangkan untuk membantu pengemudi ojek online motor mengenali rasa lelah dan beban pikiran, menentukan waktu istirahat, dan menutup hari kerja dengan lebih tenang. Proyek ini disiapkan untuk **TECHCOMFEST 2027** pada subtema *Smart Lifestyle & Digital Wellbeing* (SDG 3).

## Status aplikasi

Versi ini menyediakan halaman awal, pendaftaran dan login email melalui Supabase Auth, serta beranda yang memerlukan sesi aktif. Dari beranda, pengemudi dapat mengisi atau memperbarui Cek Waras hari ini.

Cek Waras menyimpan durasi tidur, tingkat kantuk, suasana hati, serta jam bangun dan pemicu bila diisi. Isian tersimpan satu kali per akun per tanggal WIB dan hanya dapat dibaca oleh pemilik akun. Pengguna bisa melihat catatan hari ini dan riwayatnya. Beranda menampilkan indikator awal Tenaga dan Pikiran berdasarkan isian.

Tes Reaksi berlangsung 3 menit dan bisa dibuka dari hasil Cek Waras. Ringkasan hasil disimpan setelah pengguna memilih **Simpan hasil tes**. Progres garis dasar dihitung dari hari dengan hasil tersimpan dan dikelompokkan menurut jenis perangkat.

Narik mencatat sesi melalui **Mulai → Jeda → Lanjut → Selesai**. Halaman menampilkan waktu narik di luar jeda, waktu istirahat, dan rekap sesi terakhir.

Di **Beranda → Jadwal Waras**, pengemudi dengan persetujuan data kesehatan aktif dapat menyusun jadwal hari ini atau besok. Isi jam berangkat di Profil terlebih dahulu. Jadwal memakai riwayat tidur, Cek Waras, shift, dan jeda. Jika riwayat yang relevan belum tersedia, halaman belum menampilkan Prediksi Pikiran. Pengemudi dapat menyimpan pergeseran yang lolos validasi model A.

| Fitur dalam pengembangan | Tujuan |
| --- | --- |
| Pulang Tenang | Membantu pengemudi menutup hari dengan jeda napas setelah melihat rekap sesi narik. |
| Lega | Menyediakan latihan singkat dan akses bantuan saat pengemudi merasa terbebani. |
| Kawan Waras | Membantu pengemudi memahami fitur dan menanyakan ringkasan aktivitasnya. |
| Peringatan Waras | Mengingatkan pengemudi tentang waktu istirahat atau pulang melalui pemberitahuan singkat. |

Alur penggunaan fitur dirancang untuk dipakai sebelum berangkat, saat berhenti, atau setelah selesai narik.

## Struktur aplikasi

Aplikasi memakai Next.js App Router, TypeScript, Tailwind CSS, dan Supabase Auth. Supabase menangani identitas pengguna. Next.js memeriksa sesi di server sebelum menampilkan beranda.

| Lokasi | Fungsi |
| --- | --- |
| `app/page.tsx` | Halaman awal (`/`). |
| `app/masuk/` dan `app/beranda/` | Form masuk (`/masuk`) dan halaman setelah login (`/beranda`). |
| `app/daftar/` dan `app/auth/callback/` | Form pendaftaran dan pemrosesan konfirmasi email. |
| `app/cek-waras/` | Form cek harian dan penyimpanan isian di server. |
| `app/narik/` | Penghitung waktu narik, kontrol sesi, dan rekap sesi terakhir. |
| `app/auth/` | Proses masuk dan keluar di server. |
| `lib/supabase/` dan `proxy.ts` | Konfigurasi klien Supabase di server dan pembaruan sesi. |

## Profil, persetujuan, dan penyimpanan

Buka **Beranda → Profil** untuk menyimpan aplikasi ojol, batas jam harian, jam berangkat, satu rentang jam sepi harian, dan pilihan persetujuan. Matikan persetujuan data kesehatan untuk menghentikan penyimpanan baru. Akun yang belum mengisi persetujuan Profil masih dapat memberi persetujuan per isian Cek Waras.

- **Hapus akun.** Atur `SUPABASE_SERVICE_ROLE_KEY` pada server. Alur saat ini meminta kata sandi akun email dan konfirmasi eksplisit. Relasi database menghapus catatan milik akun saat akun dihapus.
- **PHQ-4.** Panggil `recordPhq4Scores(gad2, phq2, outcome)` dari alur server setelah skoring A. Simpan kedua skor dan hasil model. Fungsi database memeriksa persetujuan kesehatan dan membatasi satu catatan per 14 hari.
- **Komunitas.** Pengurus dapat membuat baris `communities` miliknya dan membagikan kode undangan. Anggota bergabung lewat `join_community` setelah memberi persetujuan. `community_weekly_work` mengembalikan rata-rata jam kerja pekan lalu di luar jeda untuk pengurus, jika setidaknya 10 anggota yang menyetujui ikut menyumbang data.
- **Web Push.** Atur `NEXT_PUBLIC_VAPID_PUBLIC_KEY` dan aktifkan persetujuan notifikasi untuk mendaftarkan perangkat dari Profil. Pencabutan persetujuan menghapus langganan server. Pengiriman dan jadwal pengingat belum aktif.

## Fungsi baca Kawan Waras

Kawan Waras memakai fungsi server di [`lib/kawan-waras/read-tools.ts`](lib/kawan-waras/read-tools.ts). Fungsi mengambil pengguna dari sesi Supabase dan membaca tabel miliknya melalui RLS.

| Ringkasan | Fungsi TypeScript | Hasil |
| --- | --- | --- |
| `get_summary` | `getSummary({ from, to })` | Jumlah sesi, menit narik di luar jeda, dan menit istirahat. Sesi aktif dihitung sampai waktu permintaan. Bila belum ada sesi, durasi bernilai `null`. |
| `get_trends` | `getTrends({ from, to })` | Jumlah hari yang tercatat, rata-rata tidur, serta durasi tidur dan label suasana hati per tanggal. Hari tanpa catatan dilewati. |

Rentang inklusif memakai tanggal WIB berformat `YYYY-MM-DD`, maksimal 31 hari, sampai hari ini. Respons sukses berupa `{ ok: true, data }`. Respons gagal berupa `{ ok: false, error }`, dengan kode `invalid_range`, `unauthenticated`, atau `unavailable`.

Bila pengguna mengizinkan OpenAI di halaman Kawan Waras, server mengirim pesan saat ini ke Responses API untuk memahami maksudnya. Jawaban tentang jadwal, prediksi, dan ringkasan dibuat dari Supabase di server. Konfigurasi server memakai `OPENAI_API_KEY` dan `OPENAI_MODEL_CLASSIFIER`.

## Menjalankan aplikasi secara lokal

Gunakan Node.js dan npm. Pengujian lokal dilakukan dengan Node.js 24. Dari root repo, jalankan di PowerShell:

```powershell
Set-Location apps/web
npm.cmd ci
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
```

Isi `.env.local` dengan konfigurasi Supabase, lalu mulai server.

| Variabel | Nilai yang digunakan |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL dari dashboard Supabase. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key dari dashboard Supabase. |
| `APP_URL` | URL HTTPS aplikasi jika sudah di-hosting. Biarkan kosong untuk localhost. |

```powershell
npm.cmd run dev -- --hostname 127.0.0.1
```

Buka [Narik Waras di localhost](http://127.0.0.1:3000/). Di macOS atau Linux, gunakan `npm` sebagai pengganti `npm.cmd` dan `cp .env.example .env.local` untuk membuat konfigurasi pertama kali.

Terapkan migrasi yang belum berjalan dari [supabase/migrations](../../supabase/migrations) sesuai urutan nama file. Migrasi Profil, PHQ-4, Komunitas, dan Web Push dijalankan setelah migrasi perluasan Cek Waras dan penyimpanan Tes Reaksi.

Lihat [kontrak data Supabase](../../supabase/model-data-contract.md) untuk pemetaan paket model PR #9 dan cara menguji migrasinya.

### Job Jadwal Waras

Terapkan `20261217150000_save_jadwal_waras.sql` setelah migrasi kontrak data. Di database uji, jalankan [jadwal_waras.sql](../../supabase/tests/jadwal_waras.sql) hingga `jadwal_waras = PASS`. Tes memeriksa izin akun, penyimpanan ulang, dan perlindungan jadwal yang sudah diedit.

`/api/jobs/jadwal-waras` membuat jadwal dan Prediksi Pikiran untuk tanggal besok dalam WIB. `vercel.json` menjadwalkannya setiap malam pada jam 22 WIB (`15:00 UTC`). Pada paket Hobby, Vercel dapat memanggilnya kapan saja dalam jam yang dijadwalkan. Tambahkan `SUPABASE_SERVICE_ROLE_KEY` dan `CRON_SECRET` pada environment Production. Server memakai kunci Supabase untuk menulis jadwal dan prediksi, sementara pembacaan lewat halaman web memakai sesi pengguna. Jika menguji job secara manual, gunakan endpoint di deployment uji dan header `Authorization: Bearer <CRON_SECRET>`.

Repositori menyertakan `.env.example` dengan nama variabel dan nilai kosong. Git mengabaikan `.env.local`. Supabase menyediakan publishable key untuk aplikasi klien. Simpan kata sandi, kunci admin Supabase, dan token akses di luar Git serta di luar variabel berawalan `NEXT_PUBLIC_`. [Panduan API key Supabase](https://supabase.com/docs/guides/getting-started/api-keys)

## Mencoba pendaftaran setelah clone

Untuk uji coba mandiri, jalankan Supabase lokal dari root repo setelah Docker berjalan.

```powershell
npx.cmd --yes supabase start
```

CLI menerapkan migrasi di folder `supabase/migrations`. Salin **Project URL** dan kunci **Publishable** dari output perintah tadi ke `apps/web/.env.local`, lalu jalankan web. Buka [halaman daftar](http://127.0.0.1:3000/daftar), isi email uji dan kata sandi minimal 8 karakter, lalu klik **Buat akun**. Pada stack lokal, akun langsung bisa masuk. [Panduan Supabase lokal](https://supabase.com/docs/guides/local-development)

Untuk proyek Supabase bersama yang memakai konfirmasi email, aktifkan pendaftaran email dan tambah URL callback di **Authentication → URL Configuration**. Gunakan `http://127.0.0.1:3000/auth/callback` untuk uji lokal atau URL yang sama dengan `APP_URL` ditambah `/auth/callback` untuk hosting. Supabase perlu **custom SMTP** untuk mengirim konfirmasi ke alamat di luar tim Supabase. [Pengaturan redirect](https://supabase.com/docs/guides/auth/redirect-urls) · [Pengaturan SMTP](https://supabase.com/docs/guides/auth/auth-smtp)

## Menguji login

1. Buat akun uji dari halaman **Daftar**. Jika proyek memakai konfirmasi email, buka tautannya di browser yang sama.
2. Masuk di [halaman login lokal](http://127.0.0.1:3000/masuk) dan pastikan aplikasi membuka `/beranda`.
3. Muat ulang beranda untuk memeriksa sesi, lalu pilih **Keluar**. Saat sesi sudah berakhir, membuka `/beranda` langsung akan mengarahkanmu ke `/masuk`.

Jalankan `npm.cmd run lint` dan `npm.cmd run build` dari folder aplikasi untuk memeriksa kode dan build produksi.

## Deploy ke Vercel

Saat mengimpor repo, pilih framework **Next.js** dan atur **Root Directory** ke `apps/web`. Tambahkan variabel Supabase dan `APP_URL` ke pengaturan environment proyek Vercel sebelum deploy. Ulangi uji daftar, login, dan keluar pada URL hasil deploy. [Panduan deployment Vercel](https://vercel.com/docs/git)
