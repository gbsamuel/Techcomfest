# Narik Waras — logika & AI (A)

Monorepo npm workspaces. Logika dikelompokkan **per fitur**. Semua ambang bersumber (`docs/sumber-ambang.md`).

```
packages/
  models/      @narik-waras/models — logika murni (tanpa DOM/DB) + unit test (test/ mengikuti folder yang sama)
    src/cek-waras/     tenaga.ts            Indikator Tenaga (KSS, tidur, Tes Reaksi, Cek Mata)
    src/tes-reaksi/    pvt.ts               Tes Reaksi berbasis PVT-B, garis dasar pribadi
    src/cek-mata/      eyes.ts              Cek Mata: PERCLOS P80, kedipan, terpejam panjang, mata menyayu
    src/jadwal/        alertness.ts         model kewaspadaan (Three-Process Model)
                       scheduler.ts         penyusun Jadwal Waras + batas keras
                       jam-sepi.ts          usulan jam sepi (uji Fisher)
    src/pikiran/       pikiran.ts           Indikator & Prediksi Pikiran (model per pengguna)
                       data-contoh.ts       data 30 hari berlabel "contoh" (akun juri)
    src/lega/          phq4.ts              Cek pikiran 1 menit (PHQ-4)
                       krisis.ts            cek kata krisis lokal + respons tetap
    src/peringatan/    peringatan.ts        kapan notifikasi dikirim
    src/mingguan/      mingguan.ts          ringkasan pekan & wawasan tubuh–pikiran
    src/umum/          stats.ts · sumber.ts · redact.ts
  hooks/       @narik-waras/hooks — hook React tanpa tampilan (untuk B)
    src/tes-reaksi/ useReactionTest · src/cek-mata/ useEyeCheck + eye-worker · src/jadwal/ usePlan
    src/pikiran/ usePikiran · src/kawan-waras/ chat-client + useKawanWaras
  shared/      @narik-waras/shared — kontrak data (tipe tabel), mapper, konten teks (B & C)
  kawan-waras/ @narik-waras/kawan-waras — backend chatbot (Gemini, tool, batasan, mode dasar) (C)
playground/    halaman uji (bukan desain final)
docs/          kontrak data, konten, sumber ambang, audit, riset Cek Mata
```

## Perintah
| Perintah | Fungsi |
|---|---|
| `npm install` | Pasang dependensi |
| `npm test` | Unit test logika (vitest) |
| `npm run typecheck` | Cek tipe semua paket |
| `npm run play` | Halaman uji di http://127.0.0.1:5173 |

## Untuk B — cara pakai `useReactionTest`
```tsx
import { useReactionTest } from "@narik-waras/hooks";

const t = useReactionTest({
  onFinish: (r) => simpanKeServer(r),      // r.summary dikirim ke API C
});

<button onClick={t.start}>Mulai</button>
<div onPointerDown={t.respond} style={{ position: "relative" }}>   {/* area ketuk besar */}
  {t.phase === "stimulus" && (
    <Titik style={{ position: "absolute", left: `${t.stimulusPos.x * 100}%`, top: `${t.stimulusPos.y * 100}%`,
                    transform: "translate(-50%, -50%)" }} />   // posisi acak tiap stimulus
  )}
  {t.phase === "feedback" && <span>{t.lastRtMs} ms</span>}
  {t.phase === "waiting" && t.lastWasFalseStart && <span>Terlalu cepat</span>}
</div>
<ProgressBar value={t.progress} />          {/* 0..1 */}
```
| Nilai | Arti |
|---|---|
| `status` | `idle` · `running` · `finished` · `interrupted` (layar berpindah di tengah tes → minta ulang) |
| `phase` | `waiting` (layar kosong) · `stimulus` (tampilkan titik) · `feedback` (tampilkan ms) |
| `lastRtMs`, `lastWasFalseStart` | Untuk umpan balik |
| `remainingMs`, `progress` | Sisa waktu & progress bar |
| `result` | `{ summary, trials, timingFallbacks, ... }` setelah selesai |
| `start()`, `respond(e)`, `cancel()` | Aksi. Spasi di laptop otomatis = respons |

Catatan untuk B: pakai `onPointerDown` (bukan `onClick`) supaya latensi kecil; area ketuk besar; jangan ada animasi berat di layar tes. Titik muncul di **posisi acak** (`t.stimulusPos`, 0..1, tidak menempel tepi, selalu pindah dari posisi sebelumnya). Untuk mode PVT-B asli (titik tetap di tengah): `useReactionTest({ config: { stimulusPlacement: "center" } })`.
**Klaim**: dengan posisi acak, tes ini "**berbasis PVT-B**" (waktu reaksi ikut memuat gerak mata mencari titik), bukan PVT-B murni. Perbandingan tetap adil karena memakai garis dasar pribadi dengan mode yang sama.

## Untuk B — cara pakai `useEyeCheck` (bersamaan dengan Tes Reaksi)
```tsx
import { useEyeCheck, useReactionTest } from "@narik-waras/hooks";

const eye = useEyeCheck({ calibration: ambilDariLocalStorage() });
useEffect(() => { eye.preload().catch(() => {}); }, []);   // muat model saat layar Cek Waras dibuka

const t = useReactionTest({
  onFinish: (r) => { const mata = eye.stop(); simpan(r.summary, mata); },
  onInterrupt: () => eye.stop(),
});

const mulai = async () => {
  const kamera = await eye.start();   // false kalau kamera ditolak/tidak ada → Tes Reaksi TETAP jalan
  if (kamera && !eye.calibration) {
    // SEKALI per perangkat (hari pertama): 2 dtk mata terbuka, 2 dtk terpejam sampai HP bergetar.
    const c = await eye.calibrate({ onStep: (s) => tampilkanPetunjuk(s) }); // "open" | "closed" | "done" | "failed"
    if (c) simpanKeLocalStorage(c);
  }
  t.start();
};

<video ref={eye.videoRef} muted playsInline />  {/* boleh disembunyikan atau pratinjau kecil (cermin) */}
<MeterMata wajah={eye.live.face} nilai={eye.live.closure} />  {/* 0 = terbuka, 1 = terpejam */}
```
| Nilai | Arti |
|---|---|
| `status` | `idle` · `loading` · `running` · `calibrating` · `stopped` · `denied` (izin kamera ditolak) · `unsupported` · `error` |
| `live` | `{ face, closure, rawBlink, rawEar, fps }` — `closure` 0..1 sudah dinormalisasi ke mata pengguna (≈30 kali/detik) |
| `calibration`, `calibrationStep` | Kalibrasi aktif (simpan per perangkat) & langkah yang sedang berjalan |
| `metrics` | Hasil `stop()`: `quality`, `perclos`, `blinkCount`, `longBlinkCount`, `droopyRatio` (mata sayu), `meanClosure`, `effectiveFps`, `calibration` |
| `delegate` | `GPU`/`CPU` — cara model berjalan di perangkat |
| `preload()`, `start(source?)`, `calibrate()`, `resetCalibration()`, `stop()` | Aksi. `source` hanya untuk uji (kanvas/video) |

Tampilkan pesan ramah bila `denied`: "Tanpa kamera juga nggak apa-apa, tesnya tetap jalan."
Layar kalibrasi: langkah `closed` dilakukan dengan mata terpejam, jadi petunjuk "buka mata lagi" harus lewat **getar** (sudah otomatis) atau suara, bukan teks.

**Panduan posisi** — tampilkan `GUIDANCE_TEXT[eye.live.guidance]` (dari `@narik-waras/models`) selama kamera menyala: `ok` · `no_face` · `face_straight` (kepala miring >25° / HP terlalu rendah) · `too_dark`. Frame dengan kepala terlalu miring otomatis tidak dihitung.

**Cara kerja deteksi (versi 9 Des malam)**
- **Kedipan**: penyimpangan CEPAT dari garis dasar bergulir (median 1,5 dtk), dari dua sinyal sekaligus (EAR turun ≥20% ATAU skor kedip naik ≥0,15). Perubahan sudut kamera yang pelan tidak mengganggu, karena garis dasarnya ikut bergeser. Tidak butuh kalibrasi.
- **"Kedipan" > 2 dtk** bukan kedipan: dicatat sebagai **mata terpejam lama** (`longClosureCount`, tanda kantuk terkuat) bila cukup tertutup, atau sebagai mata sayu.
- **PERCLOS & mata sayu** (keadaan lambat): pakai kalibrasi pribadi (manual lebih akurat; tanpa itu perkiraan otomatis).
- **Posisi kepala** dari matriks transformasi wajah MediaPipe; **kecerahan** diukur tiap 5 frame.
- **Data mentah**: `eye.exportCsv()` → CSV angka (waktu, EAR, skor kedip, yaw, pitch, kecerahan) untuk menyetel ambang dari uji tim. Tidak berisi gambar; jangan dikirim ke server.

**Skor Lelah Mata (hasil utama Cek Mata, 9 Des malam)** — yang ditampilkan ke pengguna:
```ts
import { assessEyeFatigue, buildEyeBaseline, FATIGUE_LABEL } from "@narik-waras/models";
const f = assessEyeFatigue(metrikSesiIni, buildEyeBaseline(riwayatSesiSebelumnya));
// f.level: "segar" | "agak_lelah" | "lelah" | "tidak_terbaca" · f.score 0..100 · f.reasons[] · f.basis
```
| Tanda lelah | Sumber | Butuh garis dasar? |
|---|---|---|
| Mata lebih sayu dari biasanya | rata-rata ketertutupan & waktu setengah terpejam | Ya |
| Kedipan melambat | rata-rata durasi kedip | Ya |
| Mata lebih sering terpejam / kedipan panjang | PERCLOS, kedipan ≥500 ms | Ya |
| Mata terpejam lama ≥2 dtk | ketertutupan setelah kalibrasi | Tidak (tanda jelas) |
| Menguap | blendshape `jawOpen` ≥0,5 selama ≥1,5 dtk | Tidak |
| Kepala terangguk | pitch menyimpang ≥12° lalu kembali ≤2 dtk | Tidak |

**Aturan keselamatan (wajib diikuti B):** level terbaik adalah `tidak_ada_tanda` → tampilkan `FATIGUE_LABEL` + `f.note` ("bukan jaminan kamu segar") **tanpa warna hijau**; jangan pernah menulis "segar"/"aman". `f.basis`: `baseline` (kondisi biasamu) · `kalibrasi` (mata terbuka saat kalibrasi) · `tanda_jelas` (hanya menguap/terangguk/terpejam lama). Tanpa kalibrasi manual & garis dasar → `tidak_terbaca` + saran kalibrasi. Selalu tampilkan `f.note` bila ada. Bobot dan batas level (25/50) **[asumsi]**, disetel dari uji tim pagi segar vs malam capek. C: simpan `EyeMetrics` per sesi (angka saja) supaya garis dasar bisa dibentuk.

**Kenapa perlu kalibrasi** (perbaikan 9 Des): skor kedip MediaPipe berbeda per orang & sudut kamera. Pada uji user, kedipan asli banyak yang tidak terdeteksi dengan ambang mutlak. Sekarang nilai mentah dinormalisasi ke "mata terbuka" dan "mata terpejam" milik pengguna. Tanpa kalibrasi manual, dipakai perkiraan otomatis (kurang akurat, `calibration.method = "auto"`).

## Untuk C — data Cek Mata yang disimpan
Simpan hasil `eye.stop()` (angka saja) ke tabel `eye_metrics`: `quality`, `source`, `durationMs`, `validRatio`, `perclos`, `blinkCount`, `blinksPerMinute`, `longBlinkCount`, `meanClosure`. Hanya sesi `quality === "ok"` yang dipakai untuk garis dasar (`buildEyeBaseline` / `compareEyeToBaseline`). **Tidak ada gambar yang disimpan atau dikirim.**

## Aset model MediaPipe
Default diambil saat pertama dipakai dari CDN resmi (wasm: jsDelivr `@mediapipe/tasks-vision@1.3.0`; model: `storage.googleapis.com/mediapipe-models/face_landmarker/...`). Untuk produksi sebaiknya di-host sendiri di `/public` lalu set `useEyeCheck({ wasmBase, modelUrl })`, supaya tidak bergantung CDN saat demo.

## Untuk B — Jadwal Waras (`usePlan`)
```tsx
import { usePlan } from "@narik-waras/hooks";
const input = useMemo(() => ({
  date: besok, startHour: 6, dailyLimitHours: 8, usualWorkHours: rataRataJamNarik,
  sleeps: riwayatTidur,                       // dari C: jam Selesai semalam → jam Cek Waras
  quietHours: [13, 14], pikiran: "ringan", prediksiPikiranTinggi: false, consecutiveWorkDays: 3,
  alertness: { kssOffset, kssOffsetAt },      // dari Cek Waras pagi (morningKssOffset)
}), [/* … */]);
const { plan, lines, validate } = usePlan(input);
// plan.blocks: narik / istirahat / tidur · plan.drowsyWindows: arsiran zona ngantuk berat
// lines: kalimat penjelasan siap tampil · validate(blokDigeser) → pelanggaran batas keras
```
Batas keras: ≤ batas harian & ≤ jam narik biasanya (lebih ringan saat Pikiran berat) · ≤4 jam lalu istirahat ≥30 mnt (acuan UU LLAJ Ps. 90) · tidak narik saat perkiraan KSS ≥ 7 · selesai cukup awal untuk tidur ≥7 jam. Model & sumber parameter: komentar di `packages/models/src/jadwal/alertness.ts` dan `scheduler.ts`.

## Untuk B — Pikiran (`usePikiran`)
```tsx
import { usePikiran } from "@narik-waras/hooks";
import { dailyRecordsFrom } from "@narik-waras/shared";
const records = useMemo(() => dailyRecordsFrom({ checkins, shifts, breaks, from: hariIniMinus27, to: hariIni }), [/* … */]);
const { indicator, prediction, text } = usePikiran(records);
// indicator: "hijau" | "kuning" | "merah" (Indikator Pikiran hari ini, aturan bag. 7.1)
// prediction: { level: "rendah"|"sedang"|"tinggi", probability, method: "aturan"|"model", factors }
// text: "Besok pikiranmu kemungkinan berat (dari pola pribadimu), karena … Jadwal besok dibuat lebih ringan."
```
`toPlanInput` sudah otomatis memakai Indikator & Prediksi Pikiran untuk meringankan jadwal (bisa ditimpa manual).
Di layar: tulis "perkiraan", hindari kata "stres/depresi/cemas". Akun demo juri: `generateDemoHistory({ days: 30 })` (beri label **contoh**).

## Untuk B & C — indikator, PHQ-4, notifikasi, ringkasan pekan (11 Des, semua ambang bersumber)
| Fungsi | Untuk | Catatan |
|---|---|---|
| `assessTenaga({ kss, sleepHours, pvt, eye })` → `{ level, reasons, sources }`, `explainTenaga` | Beranda, Kawan Waras | `level: null` = belum diketahui (tampilkan abu-abu, **bukan hijau**) |
| `pikiranIndicator(...)` (sudah ada) | Beranda | |
| `PHQ4_STEM/ITEMS/OPTIONS`, `scorePhq4`, `shouldOfferPhq4`, `PHQ4_RESULT_TEXT` | Lega | satu butir per layar, selalu bisa dilewati |
| `dueNotifications(state, now)` / `planNotifications` | C: job Web Push; B: tampilan | teks tanpa pertanyaan/tombol; tiap jenis sekali/hari |
| `weeklySummary(records)`, `bodyMindInsights(records)` | tab Minggu | wawasan hanya muncul bila uji Fisher bermakna |
| `SOURCES` | layar "kenapa?" & juri | tabel lengkap: **`docs/sumber-ambang.md`**; nilai lama yang belum bersumber: **`docs/audit-asumsi.md`** |

## Untuk B — konten teks (`@narik-waras/shared` → `konten.ts`)
Butuh Bantuan (`HELP_CONTACTS`, `HELP_SCREEN`), respons pemicu instan (`TRIGGER_RESPONSE`), Atasi 2 Menit (`COPING_STEPS`, 3 langkah/pemicu, `COPING_FOLLOWUP`), Pulang Tenang (`CLOSING_LINES`, ganti `{besok}`), Kabari Rumah (`KABARI_RUMAH_MESSAGES`), persona & teks layar chat (`KAWAN_WARAS_PERSONA`). Versi baca untuk tinjauan tim: **`docs/konten.md`**. Jangan menulis ulang teks di komponen; impor dari sini supaya satu sumber.

## Untuk B — Kawan Waras (`useKawanWaras`)
```tsx
import { useKawanWaras } from "@narik-waras/hooks";
const kw = useKawanWaras();               // riwayat di localStorage perangkat (server tidak menyimpan chat)
kw.send("tadi istirahat 12.00-12.45");    // cek krisis lokal dulu, baru POST /api/chat
kw.entries.map((e, i) => /* e.text, e.pending (kartu), e.link (tombol fitur), e.crisis */);
kw.confirm(i); kw.cancel(i); kw.clear();
```
- `e.crisis` → tampilkan layar **Butuh Bantuan penuh**, bukan sekadar teks.
- `e.pending` → kartu `title` + `lines` + tombol Simpan / Ubah / Batal; status `menunggu|tersimpan|batal|gagal`.
- `e.link` → tombol ke `butuh_bantuan | atasi_2_menit | jeda_napas | tes_reaksi | jadwal | profil`.
- Timer narik aktif tanpa Jeda → banner "Pakai saat berhenti ya".

## Untuk C — backend Kawan Waras (`packages/kawan-waras`)
1. Implementasikan `KawanWarasStore` (6 fungsi, lihat `src/types.ts`): `daySummary`, `weekSummary`, `plan`, `pikiran`, `quietHours`, `apply(action)`. Semua query **ber-RLS milik pengguna login**.
2. Route: `app/api/chat/route.ts` → `handleChat(req, { store, llm: geminiFromEnv() })`; `app/api/chat/confirm/route.ts` → `handleConfirm(req, { store })`. Contoh lengkap di `src/handler.ts`.
3. Env Vercel (**jangan di repo / grup chat**): `GEMINI_API_KEY`, `GEMINI_MODEL` = **rantai model dipisah koma**, mis. `gemini-3.8-flash,gemini-3.6-flash,gemini-3.5-flash-lite`. Kuota gratis dihitung per model; kena 429 → otomatis pindah ke model berikutnya. Log `reply.reason` (`429-harian`/`429-menit`) & `reply.model` di server.
4. Batas pesan per pengguna per hari dipasang di route (kuota gratis).
5. `apply` menerima aksi yang **sudah divalidasi ulang** (tanggal ≤7 hari lalu, tidak di masa depan, rentang jam masuk akal).

**Hemat kuota (11 Des)**: (1) retrieval lokal: data hari ini/7 hari/jadwal hari ini/prediksi/jam sepi + FAQ relevan diambil di server & diselipkan ke prompt → pertanyaan data biasanya **1 permintaan** (sebelumnya 2); (2) jawaban lokal **tanpa Gemini** untuk pertanyaan cara kerja aplikasi & strategi pendapatan; (3) **mode dasar** saat Gemini tidak tersedia: catat istirahat/narik/order/libur & tanya jam narik/tidur/jadwal tetap jalan dengan aturan lokal (`reply.basic`, B tampilkan label "Mode dasar"). Store dipanggil 5 query per pesan → C boleh cache per permintaan.

Yang sudah dijaga paket ini: cek krisis (tanpa memanggil Gemini), penyamaran identitas, tool tulis → kartu konfirmasi (tidak pernah langsung simpan), maks 4 putaran tool, penjaga keluaran (diagnosis/obat/tambah jam/klaim segar → kalimat aman), Gemini gagal → pesan jelas.

## Untuk C (dan B) — kontrak data
**Draf kontrak lengkap: [`docs/kontrak-data.md`](docs/kontrak-data.md)** + tipe di `packages/shared/src/types.ts`. Mapper siap pakai di `packages/shared/src/mappers.ts`:
`estimateSleep` (Selesai semalam → Cek Waras) · `sleepsFromCheckins` · `usualWorkHours` · `consecutiveWorkDays` · `blockLogsToModel` · **`toPlanInput`** (data tersimpan → `usePlan`/`buildPlan`, termasuk kalibrasi KSS Cek Waras hari ini) · `planToRow` (jadwal → baris `plans`).
Ada 4 pertanyaan terbuka di dokumen kontrak yang perlu diputuskan bersama C.

**Aturan keselamatan kalibrasi:** KSS Cek Waras hanya boleh membuat jadwal **lebih hati-hati** (geseran 0..+3, memudar). "Merasa segar" setelah kurang tidur tidak menghapus zona rawan model.

## Untuk C — data yang disimpan
Simpan `result.summary` (angka saja) ke tabel `pvt_results`: `deviceKind`, `stimulusCount`, `validCount`, `lapses`, `falseStarts`, `medianRtMs`, `meanResponseSpeed`, `performanceScore`, plus `timingFallbacks` dan waktu mulai. `trials` boleh disimpan sebagai JSON (opsional).
Garis dasar dibentuk per `deviceKind` (`buildBaseline`), dibandingkan dengan `compareToBaseline` → `normal` / `worse` / `much_worse` / `no_baseline`.

## Status uji
**8 Des — Tes Reaksi**
- Unit test: 16/16 lulus.
- Browser, ketukan otomatis 250 ms setelah titik: terukur 252–263 ms, false start terdeteksi, berhenti tepat 20,0 dtk.

**9 Des — Cek Mata**
- Unit test: 12/12 lulus (total 28/28).
- Model termuat di web worker (GPU), dengan pemanasan saat preload.
- Kanvas kosong 6 dtk: 89 frame dianalisis (≈15 fps), 0 error, "wajah tidak terdeteksi" → kualitas `insufficient` (benar).
- **Tes Reaksi + model berjalan bersamaan**: ketukan 250 ms terukur 250–252 ms, tanpa waktu cadangan → worker tidak mengganggu pengukuran.

**9 Des (sore) — perbaikan setelah uji user dengan webcam**
- Keluhan: banyak kedipan hanya terhitung 1; mata sayu tidak terdeteksi.
- Penyebab (kesalahan desain, bukan model): ambang mutlak pada skor kedip mentah; meter menampilkan skor mentah; 15 fps dengan gambar penuh; PERCLOS P80 memang tidak menghitung mata setengah terpejam.
- Perbaikan: kalibrasi pribadi + normalisasi, histeresis kedip, ukuran "mata sayu" (eksperimental), 30 fps dengan gambar diperkecil ke 320 px dan penangkapan per frame kamera.
- Unit test 37/37 (termasuk kasus user: kedipan dengan puncak skor hanya ±0,4 → 8/8 terdeteksi dengan kalibrasi; ≥6/8 tanpa kalibrasi).
- Kanvas 6 dtk: **29,4 fps** nyata, 0 error.
- Tes Reaksi saat model 30 fps berjalan: ketukan 250 ms terukur 223–262 ms (sebelumnya 250–252 ms pada 15 fps). Masih jauh di bawah ambang lapse 355 ms, tapi presisi turun → **cek di HP**; bila terlalu bising, turunkan `fps` ke 20 selama Tes Reaksi.

**9 Des (malam) — kedipan masih kurang & bergantung sudut kamera (uji user ke-2)**
- Perbaikan: deteksi kedipan adaptif (garis dasar bergulir, dibekukan selama kedip), dua sinyal sekaligus, tolak frame kepala miring, panduan posisi & cahaya langsung, "mata terpejam lama", ekspor CSV, titik Tes Reaksi acak.
- Unit test **49/49** lulus, termasuk: 12/12 kedipan terdeteksi saat garis dasar bergeser pelan (meniru perubahan sudut kamera); geseran saja → 0 kedipan palsu; EAR saja tanpa blendshape → 12/12; mata menyayu mendadak → 0 kedipan, tercatat mata sayu; frame miring diabaikan.
- Browser: titik muncul di 6 posisi berbeda (semua di dalam area ketuk); worker 29,4 fps, 0 error, panduan "wajah belum terlihat" muncul benar.
- **Belum** diuji ulang dengan wajah sungguhan. Data uji di atas buatan (sintetis): kalau masih meleset, unduh CSV dari playground supaya ambang disetel dari data asli.

**9 Des (larut) — Cek Mata menilai tanda lelah, bukan cuma mata terpejam lama (permintaan user)**
- Ditambah: menguap, kepala terangguk, durasi kedip, Skor Lelah Mata (segar/agak lelah/lelah + alasan) dengan garis dasar pribadi.
- Unit test **57/57** lulus, termasuk: mata lebih sayu + kedipan melambat (tanpa terpejam lama) → "lelah" dengan alasannya; variasi kecil → tetap "segar"; menguap 4 dtk terdeteksi, bicara 0,4 dtk tidak; angguk 1 dtk terdeteksi, ganti posisi permanen tidak.
- Browser: worker 29,4 fps, 0 error; kartu Skor Lelah Mata tampil "belum terbaca" untuk kanvas tanpa wajah (benar).
- Belum diuji dengan wajah sungguhan.

**9 Des (malam) — ambang mata sayu disetel dari DATA ASLI (CSV berlabel 63 dtk dari user)**
- Statistik: ketertutupan normal ≤ ±0,11 (p90); mata sayu ±0,21–0,24; ambang lama 0,3 → mata sayu tidak pernah terhitung (4,9% dari ±33%).
- Ambang baru `droopyMin = 0,18`. Pada CSV asli: sayu tanpa pejam → **agak lelah** ("Mata lebih sayu dibanding saat kalibrasi"); sesi penuh → **lelah**; bagian normal → tidak ada peringatan (kelopak turun 0–4%).
- EAR sedikit lebih peka untuk mata sayu daripada skor kedip (0,24 vs 0,21).
- Unit test **72/72** (termasuk replika statistik CSV sebagai test permanen).
- **Masih n = 1 orang.** Wajib dicek ulang pada uji tim (pagi segar vs malam capek), dan sebaiknya dengan kantuk asli, bukan akting.

**9 Des (malam) — Jadwal Waras**
- `alertness.ts`: Three-Process Model dengan parameter dari Åkerstedt 2004 + Ingre 2014 (lihat komentar). Test mencocokkan perilaku dengan paper: tidur 8 jam memulihkan S ke ±13–14; melek 24 jam → titik terendah dini hari di bawah ambang 7; tidur pendek → lebih ngantuk besoknya.
- **Temuan**: dengan model tervalidasi (S + C), orang yang tidurnya cukup paling waspada di siang hari — contoh lama "istirahat 13.00 = jam rawan" tidak didukung model dan sudah dikoreksi di dokumen final.
- `quiet-hours.ts`: jam sepi dari tandaan pengemudi + usulan (rentang order atau kuartil pribadi order/jam, minimal 3 catatan konsisten).
- `scheduler.ts`: batas keras + istirahat rata seminimal mungkin, digeser ±1 jam ke jam sepi/jam jelas lebih rawan; kalibrasi KSS pagi memudar (waktu paruh 4 jam [asumsi]); "tidak ada jam aman" → saran istirahat; `validatePlan` untuk jadwal yang digeser.
- Unit test **109/109**. Demo di playground (bagian atas halaman).

**10 Des — Prediksi Pikiran**
- `pikiran.ts`: Indikator Pikiran (aturan bag. 7.1) + Prediksi Pikiran besok: aturan awal → **regresi logistik per pengguna** (L2) setelah ≥14 hari berlabel, ≥3 hari berat & ≥3 hari ringan [asumsi]. Label = suasana hati besok ≥4. Fitur: suasana hati, jam narik hari ini & rata-rata 3 hari, tidur, hari tanpa libur, banyak pemicu. Faktor penyumbang → kalimat penjelasan.
- `demo-data.ts`: 30 hari **contoh** deterministik untuk akun juri.
- Evaluasi leave-one-out pada data contoh (5 seed): **AUC 0,82–0,92, akurasi 76–83%**. ⚠ Data contoh dibuat dengan pola yang sengaja ditanam → ini hanya bukti model **bisa** belajar, BUKAN akurasi pada ojol. Akurasi sungguhan dari data uji coba (`leaveOneOut(records)` per peserta).
- `shared`: `dailyRecordsFrom`, `pikiranSummary`; `toPlanInput` otomatis meringankan jadwal saat Pikiran berat / prediksi tinggi.
- Unit test **125 + 14**.

**Belum diuji**
- Kamera sungguhan dengan wajah (browser uji tidak punya kamera) → coba di laptop: `npm run play`, buka http://127.0.0.1:5173 di Chrome.
- HP Android sungguhan. Catatan: kamera hanya jalan di `https` atau `localhost`, jadi untuk HP paling mudah lewat deploy Vercel (C) atau tunnel https.
- Kalibrasi ambang PERCLOS & kedipan panjang: uji tim pagi setelah tidur cukup vs setelah tidur larut (NARIK-WARAS-FINAL.md bag. 12).

**11 Des — audit selesai**: tidak ada lagi `[asumsi]` di kode. Jam sepi diusulkan via uji Fisher (bukan 3 catatan/2/3); geseran KSS pagi tanpa batas +3 (tetap ≥ 0, Van Dongen 2003); tidur semalam yang belum tercatat = median tidur pribadi (`PlanInput.usualSleepHours`, dihitung `toPlanInput`) atau 7 jam; sisanya dinyatakan keputusan produk/[teknis] (`docs/audit-asumsi.md`).

**11 Des — mata menyayu sejak hari pertama**: `EyeMetrics.menyayuMs` — jendela 5 dtk dibanding bagian paling terbuka sesi yang sama (batas dalam Tukey, ≥ 15 dtk berturut-turut) → Skor Lelah Mata "agak lelah" & Tenaga kuning (`MATA_MENYAYU`). Butuh tes ≥ 40 dtk (PVT-B 3 menit; uji cepat 20 dtk terlalu pendek). C: simpan `menyayuMs` di `eye_metrics`.

**11 Des — riset literatur Cek Mata**: `docs/riset-cek-mata.md` — kenapa tidak melatih dengan dataset sekarang (UTA-RLDD pun menormalkan per orang; 65,2% untuk 3 kelas), dan kalimat untuk juri.

**11 Des — Cek Mata tanpa asumsi**
- Skor Lelah Mata: bobot & ambang kalibrasi dihapus. Lelah = episode terpejam pencilan Tukey (sejak hari 1) atau garis dasar "jauh lebih buruk"; agak lelah = "lebih buruk". Tanpa garis dasar → "belum bisa dinilai". `EyeFatigue.score` selalu null (deprecated), `basis` kini `baseline | tanda_jelas`, tambahan `info` (menguap/terangguk).
- Garis dasar Tes Reaksi & Cek Mata: minimal 2 sesi + interval prediksi-t (`stats.ts`). sd minimum waktu reaksi = 1 frame 60 Hz.
- Tenaga: terangguk tidak dipakai lagi.

**11 Des — ambang bersumber**
- Baru: Indikator Tenaga, PHQ-4, Peringatan Waras, ringkasan pekan + wawasan (uji Fisher + Bonferroni) — semua ambang bersumber (`docs/sumber-ambang.md`).
- Prediksi Pikiran dirombak: model hanya dipakai bila batas bawah 95% AUC validasi silang > 0,5 (Hanley–McNeil); ambang peluang tanpa angka karangan; faktor bersumber (Virtanen 2018 ≥ 55 jam/minggu, dll.). API sama; `PikiranPrediction` kini punya `sources` & `evidence`. `MIN_TRAINING`/`PROBABILITY_LEVELS` dihapus.
- Ambang garis dasar Tes Reaksi & Cek Mata: z 1,645 / 1,96.
- Sisa nilai lama belum bersumber: `docs/audit-asumsi.md` (16, terutama Cek Mata & penyusun jadwal).

**11 Des — Kawan Waras**
- `models`: `detectCrisis` (lokal, dengan pengecualian konteks ojol: "motor/HP mau mati", "mati lampu"), `redact` (nomor HP, email, plat, alamat, jumlah uang, nama bersapaan).
- `kawan-waras` (baru): 13 tool (6 baca, `buka_fitur`, 6 tulis → kartu konfirmasi), system prompt, penjaga keluaran, FAQ draf 15 topik dari dokumen final, adaptor Gemini (SDK resmi `@google/genai` 3.9.0, function calling manual, thoughtSignature dikirim balik), handler HTTP.
- `hooks`: `chat-client` (logika murni) + `useKawanWaras`.
- Unit test: models 146 · shared 14 · kawan-waras 20 · hooks 5. Bentuk permintaan ke Gemini diuji lewat SDK asli dengan fetch palsu.
- Daftar kata krisis & penjaga keluaran = daftar kata, tidak sempurna; FAQ wajib ditinjau tim.
- **Uji Gemini asli** (`npm run coba-gemini -w @narik-waras/kawan-waras [-- 3-14]`, skrip meminta kunci, tidak disimpan): jawaban yang berhasil sudah benar (angka dari tool, kartu konfirmasi, tolak uang/obat/puisi, tidak bilang "aman", krisis tanpa Gemini). Masalah: **gemini-3.8-flash kena 429 setelah ±15–20 permintaan** dalam dua putaran → kuota gratis model ini sangat kecil. Perbaikan: coba ulang 429/503, `thinkingLevel: LOW` (10–30 dtk → 10–20 dtk), rantai model cadangan, bedakan kuota menit/harian.
- **Uji putaran 3–4 (11 Des)** dengan rantai `gemini-3.8-flash,gemini-3.6-flash,gemini-3.5-flash-lite`: 15 skenario lulus. Total **13 permintaan** (sebelumnya ±25); FAQ/uang/krisis 0 permintaan. 3.6-flash: 1–3 dtk/jawaban; 3.8-flash: 5–34 dtk (kadang menunggu batas per menit). Diperbaiki: jawaban "aman?" wajib mengikuti Tenaga di data, "narik sampai malam?" ditolak dengan alasan + Atasi 2 Menit, markdown dibuang. Pertimbangkan 3.6-flash di depan bila kecepatan lebih penting saat demo.

## Parameter yang wajib dicek ke naskah (Basner dkk. 2011, PVT-B)
Jeda acak 1–4 dtk · ambang false start 100 ms · definisi skor performa · lama umpan balik.
Bertanda `[asumsi]` di kode (disetel dari data uji): batas tunggu 30 dtk, ambang z untuk "worse"/"much_worse", minimal 3 sesi garis dasar, batas frame tertunda 50 ms.

## Parameter Cek Mata yang wajib dicek/dikalibrasi
Indeks landmark EAR (MediaPipe 468 titik) · semua ambang di bawah berlaku pada ketertutupan **setelah kalibrasi**: "tertutup" ≥0,8 (analog PERCLOS P80) · kedip masuk 0,5 / keluar 0,35 · mata sayu ≥0,3 (eksperimental, bukan ukuran baku) · kedipan panjang ≥500 ms · minimal 70% waktu wajah terdeteksi · minimal 10 fps · perkiraan otomatis (median/persentil) · selisih kalibrasi minimal (0,15 skor / 20% EAR).

## Pindah ke monorepo C
Salin `packages/models` dan `packages/hooks` apa adanya ke monorepo. Di `apps/web` (Next.js) tambahkan
`transpilePackages: ["@narik-waras/models", "@narik-waras/hooks"]` di `next.config`. Folder `playground/` tidak perlu ikut.
