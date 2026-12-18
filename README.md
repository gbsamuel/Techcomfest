# Narik Waras

**Know When to Stop.** Web app untuk pengemudi ojol: cek lelah dan beban pikiran sebelum berangkat, atur jadwal narik, dan tahu kapan harus berhenti.

Subtema: Smart Lifestyle & Digital Wellbeing · SDG 3

**Web:** https://techcomfeststj.vercel.app

## Cara mencoba

1. Buka https://techcomfeststj.vercel.app/masuk
2. Tekan **Coba tanpa daftar**, atau masuk dengan akun uji:

| Email | Kata sandi |
|---|---|
| `abangojolstj@gmail.com` | `12345678` |

Kedua akun dipakai bersama, jadi jangan isi data pribadi.

## Fitur

- **Cek Waras:** tidur, kantuk, suasana hati, dan yang sedang dipikirkan.
- **Tes Reaksi + Cek Mata:** tes ketuk singkat, dengan kamera opsional. Gambar diproses di perangkat.
- **Jadwal:** saran jam narik, istirahat, dan tidur.
- **Narik dan Istirahat:** pengatur waktu dan pengingat jeda.
- **Kawan Waras:** tanya jadwal dan ringkasan dari catatan sendiri. Pertanyaan umum dibantu Gemini.
- **Pulang Tenang dan Lega:** rekap hari, latihan napas, dan jalur ke keluarga atau Healing119.

Narik Waras bukan alat diagnosis medis.

## Teknologi

Next.js, React, TypeScript, Tailwind CSS, Supabase (akun dan database), MediaPipe (Cek Mata), Gemini API, Vercel.

## Struktur

| Folder | Isi |
|---|---|
| `apps/web` | Aplikasi web |
| `model` | Logika perhitungan Narik Waras |
| `supabase` | Skema dan migrasi database |
| `versi-sam` | Versi awal antarmuka |

## Menjalankan di komputer

```bash
cd apps/web
npm install
cp .env.example .env.local
npm run dev
```

Isi `.env.local` dengan kunci Supabase dan Gemini milikmu. Panduan lengkap ada di [apps/web/README.md](apps/web/README.md).
