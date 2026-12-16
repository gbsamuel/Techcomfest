# Narik Waras — kode logika & AI dari A (11 Des)

Folder ini = semua logika & AI yang sudah jadi dan teruji. **B dan C tidak perlu menulis ulang logikanya**, cukup memakai paket-paket ini di monorepo Next.js.

## Mulai
```
npm install
npm test          # semua unit test
npm run play      # playground (Tes Reaksi, Cek Mata, Jadwal) di http://127.0.0.1:5173 — buka di Chrome
```

## Isi
| Paket | Isi | Dipakai siapa |
|---|---|---|
| `packages/models` | Tes Reaksi (PVT-B), Cek Mata, Tenaga, model kewaspadaan & Jadwal Waras, jam sepi, Pikiran & Prediksi Pikiran, PHQ-4, Peringatan Waras, ringkasan pekan, cek krisis, penyamaran data, daftar sumber | semua (lewat paket lain) |
| `packages/shared` | **Kontrak data** (tipe tabel), mapper data → jadwal/pikiran, **konten teks** (Butuh Bantuan, respons pemicu, Atasi 2 Menit, Pulang Tenang, persona) | B & C |
| `packages/hooks` | Hook React: `useReactionTest`, `useEyeCheck`, `usePlan`, `usePikiran`, `useKawanWaras` | B |
| `packages/kawan-waras` | Backend chatbot (Gemini, tool, kartu konfirmasi, batasan, mode dasar) + handler route | C |
| `playground` | Contoh pemakaian hook | B (referensi) |

**Logika yang sudah ada (semua ambang bersumber — `docs/sumber-ambang.md`):** Tes Reaksi (PVT-B) · Cek Mata (PERCLOS P80, terpejam panjang & mata menyayu sejak hari 1, garis dasar pribadi) · **Indikator Tenaga** · Indikator & **Prediksi Pikiran** · Jadwal Waras · jam sepi · **PHQ-4** · **Peringatan Waras** (kapan notifikasi) · **ringkasan pekan & wawasan** · Kawan Waras · cek krisis.

**Dokumen di `docs/`:**
| File | Isi |
|---|---|
| `kontrak-data.md` | tabel, alur, query (C) — **wajib dibaca C** |
| `konten.md` | semua teks layar (B) — tinjau bersama |
| `sumber-ambang.md` | setiap ambang + sumbernya (untuk juri) |
| `audit-asumsi.md` | mana yang keputusan produk / teknis |
| `riset-cek-mata.md` | kenapa Cek Mata dirancang begini + kalimat untuk juri |

## Untuk B (desain + frontend)
1. Baca `README.md` bagian "Untuk B" (cara pakai tiap hook).
2. Teks layar ambil dari `shared/src/konten.ts` — versi baca: `docs/konten.md`.
3. Aturan layar penting: Cek Mata tidak pernah hijau/"segar"; Tenaga `level: null` = abu-abu "belum diketahui" (bukan hijau); notifikasi tanpa pertanyaan/tombol; krisis → layar Butuh Bantuan penuh; label "Mode dasar" di chat; PHQ-4 satu butir per layar & selalu bisa dilewati.
4. **Onboarding Cek Mata:** "Lakukan Cek Mata pertama saat kamu merasa segar, supaya aplikasi kenal kondisi matamu yang biasa." Tes Cek Mata minimal ±40 dtk (pakai PVT-B 3 menit).

## Untuk C (backend + database)
1. Baca `docs/kontrak-data.md` → tabel, query ber-RLS, dan **4 pertanyaan terbuka** (sepakati dengan A).
2. Kawan Waras: implementasikan `KawanWarasStore` (6 fungsi) + 2 route (`README.md` bagian "Untuk C — backend Kawan Waras").
3. Env Vercel: `GEMINI_API_KEY` (minta ke A lewat jalur pribadi, **jangan di repo/grup**), `GEMINI_MODEL=gemini-3.6-flash,gemini-3.8-flash,gemini-3.5-flash-lite` (3.6 di depan: 1–3 dtk/jawaban pada uji 11 Des).
4. Pasang batas pesan Kawan Waras per pengguna per hari.
5. Tabel baru: `phq4_results` (data kesehatan sensitif, RLS ketat), `notification_log`, `coping_choices`; kolom `eye_metrics.menyayu_ms`. Cron notifikasi pakai `dueNotifications`.

## Yang belum
- Uji di HP asli & alur lengkap web (setelah B & C jadi).
- Keputusan produk & parameter teknis (`docs/audit-asumsi.md`) dievaluasi dari uji coba.
- Cek Mata versi 11 Des (mata menyayu sejak hari 1) baru diuji pada CSV, **belum dengan kamera asli** (kamera laptop A tidak terdeteksi) → tolong B/C coba di laptop masing-masing: `npm run play` → PVT-B 3 menit + Cek Mata.
- Tinjau bersama: `docs/konten.md`, FAQ Kawan Waras (`kawan-waras/src/faq.ts`), daftar kata krisis.
