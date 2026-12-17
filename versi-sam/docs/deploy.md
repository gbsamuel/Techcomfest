# Panduan Deploy Narik Waras (Vercel + Supabase)

Panduan ini disusun untuk Tahap 1 (Fondasi) agar aplikasi dapat dijalankan lokal maupun di-deploy ke domain publik HTTPS.

---

## 1. Prasyarat
- Akun **GitHub** (repo monorepo).
- Akun **Supabase** (paket gratis, pilih region terdekat seperti **Singapore**).
- Akun **Vercel** (paket Hobby / gratis).
- **Google Cloud Console** (untuk OAuth Login Google).

---

## 2. Siapkan Database Supabase
1. Buat project baru di [Supabase Dashboard](https://supabase.com/dashboard).
2. Salin `Project URL` dan `anon public key` serta `service_role` key (rahasia).
3. Jalankan migrasi SQL:
   - Lewat Supabase CLI:
     ```bash
     supabase link --project-ref <PROJECT_REF>
     supabase db push
     ```
   - Atau salin isi `supabase/migrations/20261206000001_initial_schema.sql` dan jalankan di **SQL Editor** Supabase.
4. Uji kebijakan **Row Level Security (RLS)**:
   - Jalankan `supabase/tests/rls_test.sql` di **SQL Editor** Supabase (atau `psql`).
   - Skrip berjalan di dalam transaksi `BEGIN ... ROLLBACK`, sehingga aman dijalankan dan akan melempar error jika ada celah RLS.

---

## 3. Siapkan Login (Google, Email Magic Link, & Akun Demo)
1. **Site URL & Redirect URLs** di Supabase (**Authentication → URL Configuration**):
   - Site URL: `https://<domain-vercel-kamu>.vercel.app` (atau `http://localhost:3000` saat lokal).
   - Redirect URLs: tambahkan:
     - `http://localhost:3000/auth/callback`
     - `https://<domain-vercel-kamu>.vercel.app/auth/callback`
2. **Google OAuth**:
   - Buka Google Cloud Console → **APIs & Services → Credentials → Create OAuth Client ID (Web application)**.
   - Tambahkan Authorized redirect URI dari Supabase (`https://<PROJECT_REF>.supabase.co/auth/v1/callback`).
   - Masukkan `Client ID` dan `Client Secret` ke **Authentication → Providers → Google** di Supabase.
3. **Email (Magic Link)**:
   - Pastikan provider **Email** aktif di Supabase Auth (aktif secara bawaan).
4. **Akun Demo untuk Tombol "Coba sebagai juri"**:
   - Di Supabase Dashboard → **Authentication → Users → Add user** (centang *Auto Confirm User*):
     1. Buat akun demo pengemudi (sesuai `DEMO_DRIVER_EMAIL` & `DEMO_DRIVER_PASSWORD`).
     2. Buat akun demo pengurus (sesuai `DEMO_ORGANIZER_EMAIL` & `DEMO_ORGANIZER_PASSWORD`).
   - Lalu jalankan di SQL Editor untuk mengatur peran dan penanda demo:
     ```sql
     update public.profiles
     set role = 'driver', is_demo = true, display_name = 'Pak Budi (Contoh)'
     where id = (select id from auth.users where email = 'demo-pengemudi@narikwaras.example');

     update public.profiles
     set role = 'organizer', is_demo = true, display_name = 'Mas Joko (Contoh)'
     where id = (select id from auth.users where email = 'demo-pengurus@narikwaras.example');
     ```

---

## 4. Menjalankan di Lokal
1. Instal dependensi dari root monorepo:
   ```bash
   pnpm install
   ```
2. Salin `.env.example` ke `apps/web/.env.local` dan isi semua variabel Supabase serta `DEMO_*`.
3. Jalankan unit test dan dev server:
   ```bash
   pnpm test
   pnpm dev
   ```
4. Buka `http://localhost:3000`.

---

## 5. Deploy ke Vercel
1. Push seluruh monorepo ke GitHub.
2. Di Vercel, klik **Add New → Project** dan pilih repo GitHub tersebut.
3. Pada pengaturan **Project Settings**:
   - **Root Directory**: `apps/web`
   - **Framework Preset**: `Next.js`
   - **Install Command** (jika perlu override di monorepo): `pnpm install`
   - **Build Command**: `pnpm --filter @narik-waras/models build && pnpm --filter @narik-waras/ui build && pnpm --filter @narik-waras/web build`
4. Masukkan semua variabel lingkungan dari `.env.example` di **Vercel → Settings → Environment Variables**:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` *(hanya server)*
   - `DEMO_DRIVER_EMAIL`, `DEMO_DRIVER_PASSWORD` *(hanya server)*
   - `DEMO_ORGANIZER_EMAIL`, `DEMO_ORGANIZER_PASSWORD` *(hanya server)*
   - `GEMINI_API_KEY`, `VAPID_PUBLIC_KEY`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `CRON_SECRET` *(dipakai pada tahap berikutnya)*
5. Klik **Deploy**. Setelah selesai, pastikan `https://<domain>.vercel.app/api/health` mengembalikan `{"ok":true,...}`.

---

## 6. Mencegah Supabase Gratis Dijeda (Ping Harian)
Project Supabase gratis dijeda jika tidak ada aktivitas beberapa hari. Untuk menjaga database tetap aktif selama penilaian lomba, buat workflow GitHub Actions harian yang memanggil `GET https://<domain>.vercel.app/api/health` (endpoint ini mengecek tabel `profiles`).

> **Catatan Tahap 8 (Peringatan Waras):** Vercel Cron paket Hobby hanya mendukung jadwal harian, sehingga pengecekan pengingat tiap 5 menit di Tahap 8 akan memakai penjadwal eksternal atau Supabase `pg_cron` (perlu dicek ketersediaannya di paket gratis Supabase).
