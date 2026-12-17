# Narik Waras — Rancangan Arsitektur Teknis (Frontend, Backend, Database, Login)

Ditulis 4 Desember 2026. Pelengkap bagian 9 `NARIK-WARAS-PROJECT.md`. Draf awal untuk tim; boleh diubah saat implementasi, tapi prinsip privasi & keselamatan tidak boleh dilanggar.

---

> **KEPUTUSAN 6 Des 2026 — Foto Narik DIHAPUS (tanpa tangkapan layar).** Alasan: tangkapan layar sulit dikumpulkan, berisiko memuat data penumpang, dan merepotkan pengemudi yang lelah. Penggantinya:
> - **Jam kerja**: tombol Mulai/Jeda/Selesai + konfirmasi jam saat Selesai ("Tadi mulai 06.00, selesai 19.30, benar?"); lupa tombol → ditanya saat Selesai atau di Cek Waras besok pagi.
> - **Ramai/Biasa/Sepi**: 1 ketukan saat Jeda/Selesai → membentuk **jam ramai pribadi** (pengganti "jam emas" berbasis pendapatan).
> - **Pendapatan (opsional)**: pilih rentang (<100rb, 100–150rb, 150–200rb, >200rb) atau bicara 5 detik → AI mengubah suara jadi angka.
> - Jadwal Waras disusun dari zona rawan kantuk + aturan istirahat/tidur + jam ramai pribadi. Kalimat kerugian rupiah per jam tidak dipakai lagi; ganti "jam itu biasanya sepi buatmu".
> - Fitur Samarkan dan pipeline pembacaan gambar tidak diperlukan. Riset lapangan cukup wawancara + uji coba aplikasi.
> Bagian dokumen di bawah yang masih menyebut Foto Narik/tangkapan layar/jam emas berbasis pendapatan dianggap **usang** dan mengikuti keputusan ini.

## 1. Gambaran besar

```
┌───────────────────────────── BROWSER (HP / laptop) ─────────────────────────────┐
│  Next.js PWA (React + TypeScript + Tailwind)                                     │
│   • Halaman pengemudi & pengurus (responsif)                                     │
│   • Tes Reaksi (performance.now)                                                 │
│   • Cek Mata: MediaPipe Face Landmarker di Web Worker  ──► hanya ANGKA keluar    │
│   • Samarkan gambar (canvas) sebelum unggah                                      │
│   • Supabase JS client (baca/tulis data sendiri, dibatasi RLS)                   │
└───────────────┬───────────────────────────────────────────┬──────────────────────┘
                │ HTTPS (token login Supabase)              │ HTTPS
                ▼                                           ▼
┌──────────── BACKEND: Next.js Route Handlers (Vercel) ───┐  ┌──── SUPABASE ─────────┐
│  /api/extract    → Gemini API (baca angka tangkapan     │  │ Auth (Google/email)   │
│                    layar) → validasi skema → simpan     │  │ Postgres + RLS        │
│  /api/checkin    → hitung Indeks Waras                  │──►│ Fungsi SQL agregat    │
│  /api/plan/*     → model kewaspadaan + perkiraan +      │  │ (komunitas ≥10)       │
│                    penyusun jadwal → teks Gemini        │  └───────────────────────┘
│  /api/lega/*     → Atasi 2 Menit (Gemini, terstruktur)  │
│  /api/weather    → BMKG (di-cache di tabel)             │──► API publik BMKG
│  Kunci rahasia (GEMINI_API_KEY, SERVICE_ROLE) hanya di  │
│  server, tidak pernah ke browser                        │──► Gemini API (Google)
└──────────────────────────────────────────────────────────┘
```

**Pembagian tugas sederhana**
- **Frontend** menampilkan halaman, menjalankan Tes Reaksi & Cek Mata (di perangkat), menyamarkan gambar, dan membaca/menulis data milik pengguna sendiri langsung ke Supabase.
- **Backend** (Route Handlers Next.js, satu repo dengan frontend) mengerjakan hal yang butuh **kunci rahasia** atau **perhitungan berat**: memanggil Gemini, menyusun jadwal, mengambil cuaca, menghitung agregat.
- **Database** (Supabase Postgres) menyimpan semua data; **Row Level Security (RLS)** memastikan setiap orang hanya bisa membaca datanya sendiri.

---

## 2. Teknologi

| Bagian | Pilihan | Catatan |
|---|---|---|
| Framework | Next.js (App Router) + TypeScript | Frontend + backend dalam satu proyek |
| Gaya | Tailwind CSS + komponen buatan sendiri (`packages/ui`) | Tanpa template/UI kit jadi |
| PWA | Manifest + service worker | Bisa dipasang di layar utama |
| Visi di perangkat | `@mediapipe/tasks-vision` (Face Landmarker) | Di Web Worker |
| Grafik | Recharts atau visx | Dashboard |
| Database & login | Supabase (Postgres, Auth, RLS) | Paket gratis cukup untuk lomba [cek batas paket] |
| AI | Gemini API paket gratis (model Flash terbaru di paket gratis): ekstraksi tangkapan layar, Atasi 2 Menit, wawasan | Dipanggil hanya dari server; ada batas permintaan per menit/hari; data paket gratis bisa dipakai Google untuk pengembangan produk [cek ketentuan] |
| Model & jadwal | TypeScript murni di `packages/models` | Bisa diuji dengan unit test |
| Hosting | Vercel (web + API) + Supabase cloud | Link publik untuk juri |
| Uji | Vitest (unit model), Playwright (alur utama) | |

---

## 3. Login & akun

### 3.1 Alur login (versi lomba)
1. Pengguna membuka web → **Masuk dengan Google** atau **email (link masuk)**.
2. Supabase Auth membuat akun di `auth.users`.
3. **Trigger database** otomatis membuat baris di `profiles` (peran default: `driver`).
4. Pengguna baru diarahkan ke **onboarding** (aplikasi yang dipakai, BBM, target, cek awal, persetujuan).
5. Sesi tersimpan (cookie/token); di PWA pengguna tetap masuk. Opsional **PIN 4 digit** lokal untuk membuka aplikasi.

### 3.2 Akun demo untuk juri
- `demo-pengemudi@…` dan `demo-pengurus@…` dengan **data contoh 3–4 minggu** (seed SQL), diberi label "data contoh".
- Tombol "Coba sebagai juri" di landing → masuk ke akun demo (hanya baca/terbatas supaya data demo tidak rusak).

### 3.3 Peran
| Peran | Bisa melihat |
|---|---|
| `driver` | Semua data miliknya sendiri |
| `community_admin` | Data **agregat anonim** kelompok yang dia kelola (≥10 anggota); tidak bisa melihat data perorangan |

### 3.4 Setelah lomba
Login nomor HP + OTP (Supabase mendukung penyedia SMS; berbayar).

---

## 4. Database (skema awal, Postgres/Supabase)

> Semua tabel data pengguna punya kolom `user_id` dan **RLS aktif**. Waktu disimpan dalam `timestamptz` (zona Asia/Jakarta di tampilan).

```sql
-- 4.1 Profil & pengaturan
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  role text not null default 'driver' check (role in ('driver','community_admin')),
  display_name text,
  adm4_code text,                    -- kode kelurahan untuk cuaca BMKG
  created_at timestamptz default now()
);

create table driver_settings (
  user_id uuid primary key references profiles(id) on delete cascade,
  apps text[] not null default '{}', -- ['gojek','grab','maxim',...]
  vehicle text,
  fuel_cost_per_day_idr int,
  daily_target_idr int,
  max_hours_per_day numeric default 8,
  updated_at timestamptz default now()
);

create table consents (
  id bigserial primary key,
  user_id uuid references profiles(id) on delete cascade,
  scope text not null check (scope in ('work_data','health_data','camera','community')),
  granted boolean not null,
  policy_version text not null,
  created_at timestamptz default now()
);

-- 4.2 Kerja
create table shifts (
  id bigserial primary key,
  user_id uuid references profiles(id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz,
  source text default 'button'       -- 'button' | 'inferred_from_orders'
);

create table breaks (
  id bigserial primary key,
  shift_id bigint references shifts(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz
);

create table orders (                 -- hasil Foto Narik, TANPA data penumpang
  id bigserial primary key,
  user_id uuid references profiles(id) on delete cascade,
  app text not null,
  order_time timestamptz,
  amount_idr int not null,
  order_type text,                   -- ride | food | parcel | other
  confidence text,                   -- high | medium | low
  corrected_by_user boolean default false,
  created_at timestamptz default now()
);

create table daily_summaries (
  user_id uuid references profiles(id) on delete cascade,
  day date not null,
  gross_idr int, fuel_idr int, net_idr int,
  online_minutes int,
  net_per_hour_idr int,
  primary key (user_id, day)
);

-- 4.3 Kondisi (data kesehatan → butuh consent 'health_data')
create table checkins (
  id bigserial primary key,
  user_id uuid references profiles(id) on delete cascade,
  taken_at timestamptz default now(),
  kss smallint check (kss between 1 and 9),
  sleep_start timestamptz, sleep_end timestamptz,
  stress smallint check (stress between 1 and 5),
  device_type text                   -- 'touch' | 'mouse' | 'keyboard'
);

create table pvt_results (
  checkin_id bigint primary key references checkins(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  median_rt_ms int, lapses smallint, trials smallint
);

create table eye_metrics (           -- hanya angka; TIDAK ada gambar
  checkin_id bigint primary key references checkins(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  perclos numeric, long_closures smallint, blink_rate numeric,
  detection_quality text             -- good | poor
);

create table waras_index (
  checkin_id bigint primary key references checkins(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  color text check (color in ('green','yellow','red')),
  details jsonb,                     -- skor tiap sinyal vs garis dasar
  rule_version text
);

-- 4.4 Lega (stres)
create table stress_logs (
  id bigserial primary key,
  user_id uuid references profiles(id) on delete cascade,
  day date not null,
  stress smallint check (stress between 1 and 5),
  triggers text[] default '{}',      -- ['nunggu_order','order_batal',...]
  note_text text                     -- transkrip catatan suara (opsional)
);

create table coping_actions (        -- Atasi 2 Menit
  id bigserial primary key,
  user_id uuid references profiles(id) on delete cascade,
  stress_log_id bigint references stress_logs(id) on delete set null,
  problem text, chosen_action text,
  helped boolean,                    -- diisi besok malam
  created_at timestamptz default now()
);

create table screenings (
  id bigserial primary key,
  user_id uuid references profiles(id) on delete cascade,
  taken_at timestamptz default now(),
  phq4_total smallint, quality_of_life smallint,
  referral_offered boolean default false
);

-- 4.5 Jadwal
create table plans (
  id bigserial primary key,
  user_id uuid references profiles(id) on delete cascade,
  plan_type text check (plan_type in ('daily','weekly')),
  start_date date not null,
  blocks jsonb not null,             -- [{start,end,kind:'work'|'rest'|'sleep'|'off'}]
  danger_zones jsonb,                -- jam rawan kantuk
  forecast jsonb,                    -- perkiraan bersih per hari
  model_version text,
  edited_by_user boolean default false,
  created_at timestamptz default now()
);

-- 4.6 Komunitas
create table communities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  admin_id uuid references profiles(id),
  invite_code text unique not null
);

create table community_members (
  community_id uuid references communities(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  joined_at timestamptz default now(),
  primary key (community_id, user_id)
);

-- 4.7 Cache cuaca (tanpa data pribadi)
create table weather_cache (
  adm4_code text, fetched_at timestamptz, payload jsonb,
  primary key (adm4_code, fetched_at)
);
```

### 4.8 Contoh aturan RLS
```sql
alter table checkins enable row level security;

create policy "pemilik_baca" on checkins
  for select using (auth.uid() = user_id);
create policy "pemilik_tulis" on checkins
  for insert with check (auth.uid() = user_id);
create policy "pemilik_ubah" on checkins
  for update using (auth.uid() = user_id);
create policy "pemilik_hapus" on checkins
  for delete using (auth.uid() = user_id);
-- Pola yang sama untuk semua tabel ber-user_id.
```

### 4.9 Agregat komunitas (pengurus tidak pernah melihat data perorangan)
```sql
create or replace function community_weekly_stats(p_community uuid, p_week_start date)
returns table (members int, avg_daily_hours numeric, pct_no_day_off numeric, avg_kss numeric)
language sql security definer as $$
  with m as (
    select cm.user_id from community_members cm
    where cm.community_id = p_community
      and exists (select 1 from consents c
                  where c.user_id = cm.user_id and c.scope = 'community' and c.granted)
  )
  select count(*)::int, /* … rata-rata dihitung dari shifts & checkins … */ null, null, null
  from m
  having count(*) >= 10;              -- ambang anonimitas
$$;
-- Hanya bisa dipanggil oleh admin komunitas tersebut (dicek di Route Handler).
```

### 4.10 Trigger profil otomatis
```sql
create function handle_new_user() returns trigger language plpgsql security definer as $$
begin
  insert into profiles (id) values (new.id);
  return new;
end; $$;

create trigger on_auth_user_created
  after insert on auth.users for each row execute function handle_new_user();
```

---

## 5. Backend: endpoint (Next.js Route Handlers)

| Endpoint | Masuk | Proses | Keluar |
|---|---|---|---|
| `POST /api/extract` | Gambar yang **sudah disamarkan** (multipart) | Kirim ke Gemini dengan skema JSON tanpa data pribadi → validasi → simpan `orders` + perbarui `daily_summaries` → buang gambar | Daftar order untuk dikonfirmasi |
| `POST /api/checkin` | KSS, tidur, stres, hasil PVT (angka), hasil Cek Mata (angka), jenis perangkat | Hitung **Indeks Waras** vs garis dasar per perangkat → simpan → picu perbarui rencana hari ini | Warna + Kartu Jam Rawan |
| `POST /api/plan/tomorrow` | — (pakai data pengguna) | Model kewaspadaan + perkiraan per slot + cuaca → penyusun jadwal (batas keras) → teks penjelasan Gemini | Rencana Narik Besok |
| `GET /api/dashboard/week` | Minggu | Ringkasan, peta aktivitas, jam emas, tidur, kewaspadaan, stres, wawasan | Data dashboard |
| `POST /api/plan/week` | Jadwal usulan/hasil geser | Validasi batas keras, hitung ulang perkiraan | Jadwal + peringatan |
| `POST /api/lega/solve` | Pemicu stres + konteks | Alur 4 langkah terstruktur via Gemini; deteksi kata krisis → respons krisis | Opsi langkah / respons krisis |
| `GET /api/weather?adm4=` | Kode kelurahan | Ambil dari cache atau BMKG | Prakiraan |
| `GET /api/community/:id/stats` | Minggu | Cek pemanggil adalah admin → fungsi agregat (≥10) | Agregat anonim |
| `DELETE /api/account` | — | Hapus semua data pengguna (cascade) + akun | Konfirmasi |

**Keamanan backend**
- Setiap request memeriksa token login Supabase; tanpa login → 401.
- `GEMINI_API_KEY` dan `SUPABASE_SERVICE_ROLE_KEY` hanya di variabel lingkungan server (Vercel).
- Batasi ukuran & jumlah gambar per request; batasi frekuensi panggilan AI per pengguna.
- Log tanpa isi gambar/teks mentah dari model.

---

## 6. Frontend: struktur halaman

```
apps/web/app/
├─ (public)/page.tsx                 # Landing
├─ (public)/privasi/page.tsx         # Kebijakan privasi
├─ (auth)/masuk/page.tsx             # Login Google/email + "Coba sebagai juri"
├─ (driver)/onboarding/...           # Aplikasi, BBM, target, cek awal, persetujuan
├─ (driver)/beranda/page.tsx         # Status hari ini, Kartu Jam Rawan, tombol utama
├─ (driver)/cek-waras/page.tsx       # Pertanyaan → Tes Reaksi + Cek Mata → hasil
├─ (driver)/narik/page.tsx           # Timer, mode diam
├─ (driver)/foto-narik/page.tsx      # Pilih gambar → Samarkan → unggah → konfirmasi
├─ (driver)/hari-ini/page.tsx        # Kartu Hari Ini + Lega malam
├─ (driver)/rencana/page.tsx         # Rencana Narik Besok
├─ (driver)/pekan/page.tsx           # Dashboard Pekan Waras
├─ (driver)/jadwal-minggu/page.tsx   # Editor Jadwal Minggu Depan
├─ (driver)/lega/page.tsx            # Atasi 2 Menit, Jeda Napas, bantuan
├─ (driver)/profil/page.tsx          # Pengaturan, privasi, hapus akun
├─ (community)/komunitas/page.tsx    # Dashboard agregat
└─ api/...                           # Route Handlers (bagian 5)
```

- **Layout responsif**: HP = bilah navigasi bawah; laptop = sidebar.
- **State**: data server lewat Supabase client + React Query (cache, offline ringan).
- **Cek Mata**: `workers/face.worker.ts` menerima frame video, mengembalikan angka kedip/keterbukaan mata per frame; halaman menghitung PERCLOS selama 3 menit.
- **Samarkan**: komponen `<RedactCanvas>` (kotak hitam yang bisa diseret, potong) → ekspor gambar baru → baru diunggah.

---

## 7. Struktur monorepo

```
narik-waras/
├─ apps/web/                 # Next.js (frontend + Route Handlers)
├─ packages/models/          # alertness.ts, forecast.ts, scheduler.ts, waras-index.ts (+ tes)
├─ packages/ui/              # komponen & ikon buatan sendiri
├─ supabase/
│  ├─ migrations/            # skema bagian 4 + RLS + fungsi
│  └─ seed.sql               # data contoh untuk akun demo
├─ docs/                     # dokumen proyek, privasi, hasil uji
└─ README.md                 # masalah, fitur, cara menjalankan, bagian yang dibantu AI
```

---

## 8. Alur data contoh (end-to-end)

**Pagi — Cek Waras**
1. Browser: pengemudi menjawab KSS/tidur/stres → Tes Reaksi berjalan; Web Worker MediaPipe menghitung angka mata.
2. Browser → `POST /api/checkin` (angka saja).
3. Server: ambil garis dasar per perangkat dari DB → hitung Indeks Waras → simpan → perbarui rencana hari ini → kirim warna + jam rawan.

**Malam — Foto Narik**
1. Browser: pilih gambar → samarkan → `POST /api/extract`.
2. Server: Gemini membaca angka sesuai skema → validasi → simpan `orders` → hitung `daily_summaries` → gambar dibuang.
3. Browser: tampil Kartu Hari Ini → Lega (stres + pemicu) → `POST /api/plan/tomorrow` → Rencana Narik Besok.

---

## 9. Lingkungan & deploy
| Variabel | Lokasi |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Frontend (aman, dibatasi RLS) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server saja** |
| `GEMINI_API_KEY` | **Server saja** |

Deploy: push ke GitHub → Vercel membangun otomatis; migrasi Supabase dijalankan dengan Supabase CLI. Siapkan **data seed** untuk akun demo sebelum pengumpulan.

---

## 9b. Panduan deploy

### Opsi A — Next.js + Supabase (disarankan)
1. **Supabase**: buat proyek (pilih region terdekat, misalnya Singapura) → catat URL & kunci.
2. **Database**: `supabase link` lalu `supabase db push` untuk menjalankan migrasi; jalankan `seed.sql` untuk akun demo.
3. **Login Google**: buat OAuth Client di Google Cloud Console → isi Client ID/Secret di Supabase Auth → tambahkan URL situs & redirect (`https://<domain>/auth/callback`) di pengaturan Supabase.
4. **Vercel**: impor repo GitHub → set *Root Directory* `apps/web` → isi variabel lingkungan (bagian 9) → deploy. Setiap push ke `main` otomatis deploy ulang; setiap PR dapat link pratinjau.
5. **Domain**: pakai `*.vercel.app` (gratis, sudah HTTPS) atau domain sendiri.
6. **Batas waktu fungsi**: panggilan Gemini untuk beberapa gambar bisa lama → atur `maxDuration` di Route Handler sesuai batas paket Vercel [cek batas paket terbaru].

### Opsi B — Laravel
1. **Hosting PHP**: Railway, Render, Laravel Cloud, atau VPS [cek paket/kredit gratis terbaru].
2. **Database**: MySQL/PostgreSQL terkelola di penyedia yang sama.
3. **Build**: `composer install --no-dev`, `npm ci && npm run build` (Vite), `php artisan migrate --force`, `php artisan db:seed` (akun demo), `php artisan config:cache`.
4. **Variabel**: `APP_KEY`, `APP_URL`, kredensial DB, `GEMINI_API_KEY`, kredensial Google OAuth (Socialite).
5. **Antrian (opsional)**: kalau ekstraksi gambar lama, jalankan *queue worker* agar request tidak timeout.
6. **HTTPS**: pastikan aktif (penyedia di atas biasanya otomatis).

### Opsi gratis tanpa dijeda (4 Des 2026, cek ketentuan terbaru)
| Kebutuhan | Pilihan gratis | Catatan |
|---|---|---|
| Hosting Next.js | Vercel Hobby, Cloudflare Pages, Netlify | Tidak "tidur" seperti server; fungsi serverless bisa sedikit lambat di panggilan pertama |
| Database (tetap Supabase) | Supabase gratis + **ping harian otomatis** (GitHub Actions terjadwal atau Vercel Cron memanggil endpoint yang membaca DB) | Cara paling sederhana agar proyek tidak dijeda karena tidak aktif |
| Database alternatif | Neon (Postgres), Cloudflare D1, Firebase Firestore, MongoDB Atlas M0 | Neon "tidur" saat diam tapi bangun otomatis saat ada query; login perlu Auth.js/Firebase Auth |
| Laravel | Oracle Cloud Always Free (VM) | Gratis dan tidak tidur, tapi harus mengurus server sendiri; pendaftaran butuh verifikasi kartu |
| AI tanpa biaya | Baca angka tangkapan layar dengan **Tesseract.js di browser** + aturan parsing; LLM hanya untuk teks | Lebih rapuh dari LLM multimodal; Gemini API paket gratis bisa dipakai, dengan batas pemakaian |

**Rekomendasi**: Next.js di Vercel + Supabase + ping harian otomatis.

### Wajib dicek sebelum mengumpulkan (kedua opsi)
- [ ] **HTTPS aktif**: browser hanya mengizinkan kamera (Cek Mata) di situs HTTPS.
- [ ] **Server tidak "tidur"**: beberapa paket gratis menidurkan proyek/server saat lama tidak dipakai (Supabase gratis dijeda setelah tidak aktif beberapa hari; beberapa hosting gratis "cold start") [cek ketentuan terbaru]. Selama masa penilaian, pastikan tetap aktif (akses berkala/jadwal ping, atau naikkan paket sementara).
- [ ] Akun demo pengemudi & pengurus bisa masuk dan datanya terisi.
- [ ] Dicoba dari HP lain & jaringan seluler (bukan Wi-Fi rumah).
- [ ] Lighthouse mobile & uji di HP murah.
- [ ] Repo GitHub publik, README lengkap, tanpa kunci rahasia di kode.

## 10. Urutan membangun (disarankan)
1. Repo + Supabase + login Google/email + trigger profil + RLS.
2. Onboarding & persetujuan.
3. Timer narik → Foto Narik (Samarkan + ekstraksi) → Kartu Hari Ini.
4. Cek Waras (Tes Reaksi → Cek Mata → Indeks Waras).
5. `packages/models` (model kewaspadaan, perkiraan, penyusun jadwal) + Rencana Narik Besok + Kartu Jam Rawan.
6. Dashboard Pekan Waras + Jadwal Minggu Depan.
7. Lega + skrining + protokol krisis.
8. Dashboard Komunitas (agregat ≥10).
9. Seed data demo, uji di HP murah & laptop, deploy final.
