# Ambang & sumbernya — Narik Waras

> Dibangkitkan dari kode (`packages/models/src/umum/sumber.ts` + konstanta). Jangan diubah manual: jalankan `npm run sumber -w @narik-waras/models`.
> Jenis sumber: **ilmiah** · **resmi** · **statistik** · **berita** · **desain** (keputusan produk, bukan klaim ilmiah).

## Indikator Tenaga

| Ambang | Nilai | Arti | Sumber |
|---|---|---|---|
| `kssRed` | 7 | KSS ≥ nilai → merah | [ingre2014](#ingre2014), [anderson2023](#anderson2023) |
| `kssYellow` | 6 | KSS = nilai → kuning | [kssAnchors](#kssanchors), [anderson2023](#anderson2023) |
| `sleepRedBelow` | 5 | tidur < nilai jam → merah | [tefft2016](#tefft2016) |
| `sleepYellowBelow` | 7 | tidur < nilai jam → kuning | [tefft2016](#tefft2016), [watson2015](#watson2015) |
| `muchWorseZ` | 1.96 | Tes Reaksi / Cek Mata z ≥ nilai → 'jauh lebih buruk' | [normal95](#normal95) |

## Prediksi Pikiran — faktor

| Ambang | Nilai | Arti | Sumber |
|---|---|---|---|
| `moodHeavy` | 4 | suasana hati ≥ nilai = pikiran berat (label) | [produk](#produk) |
| `longDayHours` | 8 | narik > nilai jam sehari | [uuLlaj90](#uullaj90) |
| `longWeekHours` | 55 | narik ≥ nilai jam dalam 7 hari | [virtanen2018](#virtanen2018) |
| `shortSleepHours` | 7 | tidur < nilai jam | [watson2015](#watson2015), [konjarski2018](#konjarski2018) |
| `noDayOffDays` | 7 | ≥ nilai hari berturut-turut narik | [uuNaker79](#uunaker79) |
| `manyTriggers` | 2 | ≥ nilai pemicu sekaligus | [produk](#produk) |

Model per pengguna dipakai hanya bila batas bawah 95% AUC validasi silang > 0,5 ([hanley1982](#hanley1982)). Tingkat dari model: tinggi = peluang ≥ 0,5; sedang = di atas rata-rata pribadi ([logistik](#logistik)). Tingkat dari aturan (tinggi = pikiran hari ini berat + ≥ 1 faktor lain; sedang = ≥ 1 faktor) = **keputusan produk** ([produk](#produk)).

## PHQ-4

| Ambang | Nilai | Arti | Sumber |
|---|---|---|---|
| `depression` | 3 | PHQ-2 ≥ nilai → positif | [kroenke2003](#kroenke2003), [lowe2010](#lowe2010) |
| `anxiety` | 3 | GAD-2 ≥ nilai → positif | [plummer2016](#plummer2016), [lowe2010](#lowe2010) |
| `minIntervalDays` | 14 | jarak minimal antar-penawaran (hari) | [kroenke2003](#kroenke2003) |

## Peringatan Waras

| Ambang | Nilai | Arti | Sumber |
|---|---|---|---|
| `maxContinuousMinutes` | 240 | narik berturut-turut (menit) → wajib istirahat | [uuLlaj90](#uullaj90) |
| `minBreakMinutes` | 30 | istirahat sah minimal (menit) | [uuLlaj90](#uullaj90) |
| `defaultDailyLimitHours` | 8 | batas harian bawaan (jam) | [uuLlaj90](#uullaj90) |
| `warnLeadMinutes` | 30 | peringatan dini sebelum 4 jam / batas (menit) | [produk](#produk) |
| `checkinLeadMinutes` | 15 | pengingat Cek Waras sebelum berangkat (menit) | [produk](#produk) |

## Ringkasan pekan & wawasan

| Ambang | Nilai | Arti | Sumber |
|---|---|---|---|
| `defaultDailyLimitHours` | 8 | batas harian (jam) | [uuLlaj90](#uullaj90) |
| `minSleepHours` | 7 | tidur cukup (jam) | [watson2015](#watson2015) |
| `consecutiveDaysOver` | 7 | hari berturut-turut tanpa libur | [uuNaker79](#uunaker79) |
| `heavyMood` | 4 | suasana hati ≥ nilai = pikiran berat | [produk](#produk) |
| `alpha` | 0.05 | ambang p (dibagi jumlah wawasan) | [fisher](#fisher), [bonferroni](#bonferroni) |

## Daftar sumber

### ingre2014
**ilmiah** · dicek 2026-12-09

Ingre M, Van Leeuwen W, Klemets T, et al. Validating and extending the three process model of alertness in airline operations. PLOS ONE 2014;9(10):e108679.

Dipakai: KSS = 9,68 − 0,46 × kewaspadaan; ngantuk berat didefinisikan KSS ≥ 7.

https://doi.org/10.1371/journal.pone.0108679

### anderson2023
**ilmiah** · dicek 2026-12-11

Anderson C, Cai AWT, Lee ML, et al. Feeling sleepy? stop driving—awareness of fall asleep crashes. Sleep 2023;46(11):zsad136.

Dipakai: 16 pekerja shift, mobil berinstrumen di lintasan tertutup: semua kejadian rem darurat didahului KSS ≥ 7 dalam 15 menit sebelumnya; tidak ada kejadian berat tanpa gejala yang terasa; KSS, gejala mata, dan 'nodding off' memprediksi microsleep (AUC 0,65–0,73). KSS 6 dilabeli 'some signs of sleepiness'.

https://doi.org/10.1093/sleep/zsad136

### kaida2006
**ilmiah** · dicek 2026-12-11

Kaida K, Takahashi M, Åkerstedt T, et al. Validation of the Karolinska sleepiness scale against performance and EEG variables. Clin Neurophysiol 2006;117(7):1574–81.

Dipakai: Median waktu reaksi, lapse PVT, dan daya alfa/teta EEG naik bermakna seiring naiknya KSS (lapse r = 0,56) → KSS valid mengukur kantuk.

https://doi.org/10.1016/j.clinph.2006.03.011

### kssAnchors
**ilmiah** · dicek 2026-12-11

Åkerstedt T, Gillberg M. Subjective and objective sleepiness in the active individual. Int J Neurosci 1990;52:29–37 (label skala versi setiap angka berlabel, dikutip Anderson 2023 & Wikipedia KSS).

Dipakai: 5 = tidak waspada & tidak ngantuk · 6 = ada sedikit tanda ngantuk · 7 = ngantuk tapi tidak perlu usaha untuk tetap terjaga · 8 = ngantuk, perlu sedikit usaha · 9 = sangat ngantuk, melawan kantuk.

### tefft2016
**ilmiah** · dicek 2026-12-11

Tefft BC. Acute Sleep Deprivation and Risk of Motor Vehicle Crash Involvement. AAA Foundation for Traffic Safety, 2016.

Dipakai: Dibanding tidur ≥ 7 jam dalam 24 jam terakhir, laju tabrakan: 6–7 jam 1,3×; 5–6 jam 1,9×; 4–5 jam 4,3× (setara perkiraan NHTSA untuk kadar alkohol ≈ 0,08); < 4 jam 11,5×. Data tidur dilaporkan sendiri; tabrakan 00.00–06.00 tidak termasuk.

https://aaafoundation.org/acute-sleep-deprivation-risk-motor-vehicle-crash-involvement/

### watson2015
**resmi** · dicek 2026-12-09

Watson NF, et al. Recommended amount of sleep for a healthy adult: a joint consensus statement of the AASM and SRS. Sleep 2015;38(6):843–4.

Dipakai: Orang dewasa sebaiknya tidur ≥ 7 jam per malam secara teratur.

https://doi.org/10.5665/sleep.4716

### normal95
**statistik** · dicek 2026-12-11

Konvensi uji dua sisi α = 0,05 (z = 1,96); dipakai untuk perubahan bermakna individual, mis. reliable change index — Jacobson NS, Truax P. J Consult Clin Psychol 1991;59(1):12–9.

Dipakai: Nilai di luar ±1,96 simpangan baku dari rata-rata pribadi = di luar 95% variasi biasanya → dianggap perubahan yang bermakna, bukan kebetulan.

https://doi.org/10.1037//0022-006x.59.1.12

### normal90
**statistik** · dicek 2026-12-11

Konvensi uji satu sisi α = 0,05 (z = 1,645).

Dipakai: Nilai lebih buruk dari 95% variasi pribadi pada satu arah → 'lebih buruk dari biasanya'.

### fisher
**statistik** · dicek 2026-12-11

Uji eksak Fisher untuk tabel 2×2 (Fisher RA, Statistical Methods for Research Workers, 1925); ambang p < 0,05.

Dipakai: Menguji apakah dua proporsi berbeda tanpa asumsi sampel besar — cocok untuk data puluhan hari per orang.

### bonferroni
**statistik** · dicek 2026-12-11

Koreksi Bonferroni untuk banyak uji sekaligus (Dunn OJ. Multiple comparisons among means. J Am Stat Assoc 1961;56:52–64).

Dipakai: Bila m uji dilakukan bersamaan, tiap uji memakai ambang α/m supaya peluang ada temuan palsu tetap ≤ α.

### konjarski2018
**ilmiah** · dicek 2026-12-11

Konjarski M, Murray G, Lee VV, Jackson ML. Reciprocal relationships between daily sleep and mood: a systematic review of naturalistic prospective studies. Sleep Med Rev 2018;42:47–58.

Dipakai: Studi harian di kehidupan nyata: lama & kualitas tidur berhubungan timbal balik dengan suasana hati pada hari berikutnya.

https://doi.org/10.1016/j.smrv.2018.05.005

### virtanen2018
**ilmiah** · dicek 2026-12-11

Virtanen M, Jokela M, Madsen IE, et al. Long working hours and depressive symptoms: systematic review and meta-analysis. Scand J Work Environ Health 2018;44(3):239–50.

Dipakai: 189.729 orang, 35 negara: kerja panjang (umumnya ≥ 55 jam/minggu) berkaitan dengan munculnya gejala depresi (1,14; 95% CI 1,03–1,25); di negara Asia lebih kuat (1,50; 1,13–2,01).

https://doi.org/10.5271/sjweh.3712

### bagnara2025
**ilmiah** · dicek 2026-12-11

Bagnara L, Moeck EK, Kuppens P, Bianchi V, Koval P. Why do feelings persist over time in daily life? Emotion 2025;25(8):1944–57.

Dipakai: Delapan data harian (948 orang, 73.472 pengukuran): emosi wajar punya momentum (emotional inertia) — perasaan saat ini ikut memprediksi perasaan berikutnya.

https://doi.org/10.1037/emo0001541

### hanley1982
**statistik** · dicek 2026-12-11

Hanley JA, McNeil BJ. The meaning and use of the area under a receiver operating characteristic (ROC) curve. Radiology 1982;143(1):29–36.

Dipakai: AUC = peluang kasus positif diberi skor lebih tinggi daripada kasus negatif; ada rumus galat baku tertutup untuk AUC → batas bawah 95% di atas 0,5 berarti lebih baik dari tebak acak.

https://doi.org/10.1148/radiology.143.1.7063747

### logistik
**statistik** · dicek 2026-12-11

Sifat regresi logistik: keluaran = peluang kejadian.

Dipakai: Peluang ≥ 0,5 = kejadian lebih mungkin terjadi daripada tidak; peluang di atas rata-rata pribadi = lebih mungkin dari biasanya.

### perclosP80
**resmi** · dicek 2026-12-11

FHWA Tech Brief FHWA-MCRT-98-006 (1998), merangkum Dinges DF & Mallis M, NHTSA DOT HS 808 762 (1998); definisi dari Wierwille dkk. 1994.

Dipakai: PERCLOS P80 = proporsi waktu mata ≥ 80% tertutup; dari ukuran yang diuji, PERCLOS paling andal & valid dan satu-satunya yang berkorelasi tinggi dengan lapse PVT.

https://rosap.ntl.bts.gov/view/dot/113

### ingre2006
**ilmiah** · dicek 2026-12-11

Ingre M, Åkerstedt T, Peters B, Anund A, Kecklund G. Subjective sleepiness, simulated driving performance and blink duration: examining individual differences. J Sleep Res 2006;15(1):47–53.

Dipakai: Durasi kedip naik bermakna seiring KSS (makin curam di KSS tinggi), dengan perbedaan antar-orang yang besar pada nilai dasarnya.

https://doi.org/10.1111/j.1365-2869.2006.00504.x

### schleicher2008
**ilmiah** · dicek 2026-12-11

Schleicher R, Galley N, Briest S, Galley L. Blinks and saccades as indicators of fatigue in sleepiness warnings: looking tired? Ergonomics 2008;51(7):982–1010.

Dipakai: 129 peserta: durasi kedip, jeda membuka kelopak, interval kedip, dan kecepatan menutup kelopak = indikator kantuk terbaik; perbedaan antar-orang besar pada semua variabel.

https://doi.org/10.1080/00140130701817062

### alvaro2016
**ilmiah** · dicek 2026-12-11

Alvaro PK, Jackson ML, Berlowitz DJ, Swann P, Howard ME. Prolonged eyelid closure episodes during sleep deprivation in professional drivers. J Clin Sleep Med 2016;12(8):1099–103.

Dipakai: 20 pengemudi profesional, 24 jam tanpa tidur: episode kelopak tertutup makin sering & panjang (hingga 7–18 dtk setelah 20 jam terjaga); panjangnya berkorelasi dengan simpangan lajur, waktu rem, tabrakan, lapse, dan KSS. Rata-rata dapat menyembunyikan episode panjang.

https://doi.org/10.5664/jcsm.6044

### tukey1977
**statistik** · dicek 2026-12-11

Tukey JW. Exploratory Data Analysis. Addison-Wesley, 1977 (batas pencilan 'far out' = Q3 + 3·IQR).

Dipakai: Nilai di atas Q3 + 3 × jarak antar-kuartil termasuk pencilan jauh — tidak bergantung angka tetap & tahan terhadap beberapa nilai ekstrem.

### prediksiT
**statistik** · dicek 2026-12-11

Interval prediksi untuk satu pengamatan baru dari sampel normal: x̄ ± t(n−1)·s·√(1 + 1/n) (mis. Hahn GJ, Meeker WQ. Statistical Intervals. Wiley, 1991).

Dipakai: Dengan sedikit sesi garis dasar, batas 'lebih buruk dari biasanya' melebar otomatis (t besar) — mencegah kesimpulan gegabah tanpa angka minimal karangan.

### vanDongen2003
**ilmiah** · dicek 2026-12-11

Van Dongen HP, Maislin G, Mullington JM, Dinges DF. The cumulative cost of additional wakefulness. Sleep 2003;26(2):117–26.

Dipakai: 48 orang dewasa, tidur dibatasi 4/6/8 jam selama 14 hari: kinerja kognitif terus turun bergantung dosis, sedangkan rasa ngantuk yang dilaporkan hanya naik sedikit dan tidak membedakan 6 jam vs 4 jam → laporan sendiri meremehkan dampak kurang tidur.

https://doi.org/10.1093/sleep/26.2.117

### hirshkowitz2015
**resmi** · dicek 2026-12-11

Hirshkowitz M, Whiton K, Albert SM, et al. National Sleep Foundation's sleep time duration recommendations: methodology and results summary. Sleep Health 2015;1(1):40–3.

Dipakai: Panel 18 ahli (metode RAND/UCLA): durasi tidur yang tepat untuk dewasa muda & dewasa 7–9 jam.

https://doi.org/10.1016/j.sleh.2014.12.010

### kroenke2003
**ilmiah** · dicek 2026-12-11

Kroenke K, Spitzer RL, Williams JB. The Patient Health Questionnaire-2: validity of a two-item depression screener. Med Care 2003;41(11):1284–92.

Dipakai: PHQ-2 menanyakan 2 minggu terakhir, tiap butir 0–3. Skor ≥ 3: sensitivitas 83%, spesifisitas 92% untuk depresi mayor; 3 = titik potong optimal untuk penapisan (n = 6000; wawancara 580).

https://doi.org/10.1097/01.MLR.0000093487.78664.3C

### plummer2016
**ilmiah** · dicek 2026-12-11

Plummer F, Manea L, Trepel D, McMillan D. Screening for anxiety disorders with the GAD-7 and GAD-2: a systematic review and diagnostic metaanalysis. Gen Hosp Psychiatry 2016;39:24–31.

Dipakai: GAD-2 titik potong 3: sensitivitas gabungan 0,76, spesifisitas 0,81 untuk GAD (6 sampel).

https://doi.org/10.1016/j.genhosppsych.2015.11.005

### kroenke2009
**ilmiah** · dicek 2026-12-11

Kroenke K, Spitzer RL, Williams JB, Löwe B. An ultra-brief screening scale for anxiety and depression: the PHQ-4. Psychosomatics 2009;50(6):613–21.

Dipakai: PHQ-4 = PHQ-2 + GAD-2; valid untuk mendeteksi gangguan cemas & depresi (n = 2149, 15 klinik layanan primer).

https://doi.org/10.1176/appi.psy.50.6.613

### lowe2010
**ilmiah** · dicek 2026-12-11

Löwe B, Wahl I, Rose M, et al. A 4-item measure of depression and anxiety: validation and standardization of the PHQ-4 in the general population. J Affect Disord 2010;122(1-2):86–95.

Dipakai: Populasi umum Jerman (n = 5030): skor PHQ-2 = 3 dan GAD-2 = 3 berada di persentil 93,4% dan 95,2%.

https://doi.org/10.1016/j.jad.2009.06.019

### dian2022
**ilmiah** · dicek 2026-12-11

Dian CN, Effendy E, Amin MM. The Validation of Indonesian Version of Patient Health Questionnaire-9. Open Access Maced J Med Sci 2022;10(T7):193–8. CC BY-NC 4.0.

Dipakai: Terjemahan maju-mundur PHQ-9 bahasa Indonesia (Tabel 1), 500 mahasiswa kedokteran, α Cronbach 0,885.

https://doi.org/10.3889/oamjms.2022.9293

### pkmPesanggrahan
**resmi** · dicek 2026-12-11

Puskesmas Pesanggrahan, Jakarta Selatan. Skrining PHQ-4 (aplikasipkcpsg.jakarta.go.id), diakses 11 Des 2026.

Dipakai: Kalimat butir cemas & pilihan jawaban PHQ-4 bahasa Indonesia yang dipakai di fasilitas kesehatan. Halaman TIDAK menyebut rujukan terjemahan/validasi.

https://aplikasipkcpsg.jakarta.go.id/skrining/skrining/test/phq-4

### budikayanti2019
**ilmiah** · dicek 2026-12-11

Budikayanti A, Larasari A, Malik K, et al. Screening of GAD in Patients with Epilepsy: Using a Valid and Reliable Indonesian Version of GAD-7. Neurol Res Int 2019:5902610.

Dipakai: Adaptasi GAD-7 bahasa Indonesia (langkah WHO) mengganti 'more than half the days' menjadi 'lebih dari separuh 2 minggu' — mendukung pilihan jawaban berbasis minggu.

https://doi.org/10.1155/2019/5902610

### uuLlaj90
**resmi** · dicek 2026-12-11

UU No. 22 Tahun 2009 tentang Lalu Lintas dan Angkutan Jalan, Pasal 90 ayat (2)–(3).

Dipakai: Waktu kerja pengemudi kendaraan umum paling lama 8 jam sehari; setelah 4 jam mengemudi berturut-turut wajib istirahat paling singkat ½ jam. (Mengikat perusahaan angkutan umum; untuk ojol dipakai sebagai ACUAN.)

https://pasal.id/peraturan/uu/uu-no-22-tahun-2009/pasal-90

### uuLlaj106
**resmi** · dicek 2026-12-07

UU No. 22 Tahun 2009, Pasal 106 ayat (1) & Pasal 283.

Dipakai: Pengemudi wajib mengemudi dengan wajar dan penuh konsentrasi; melakukan kegiatan lain yang mengganggu konsentrasi dapat dipidana.

### uuNaker79
**resmi** · dicek 2026-12-11

UU No. 13 Tahun 2003 Pasal 79 ayat (2) huruf b, sebagaimana diubah UU No. 6 Tahun 2023 (Cipta Kerja).

Dipakai: Istirahat mingguan 1 hari untuk 6 hari kerja dalam 1 minggu. (Untuk pekerja; ojol berstatus mitra → dipakai sebagai ACUAN.)

### fitz2019
**ilmiah** · dicek 2026-12-11

Fitz N, Kushlev K, Jagannathan R, et al. Batching smartphone notifications can improve well-being. Comput Hum Behav 2019;101:84–94.

Dipakai: Eksperimen acak lapangan (n = 237): notifikasi dikelompokkan 3×/hari → stres lebih rendah & kendali lebih baik; notifikasi tiap jam hampir tanpa manfaat.

https://doi.org/10.1016/j.chb.2019.07.016

### healing119
**berita** · dicek 2026-12-11

ANTARA, InfoPublik, detikHealth, Liputan6 (2025–2026) tentang layanan Healing119 Kemenkes.

Dipakai: Telepon 119 ekstensi 8, gratis, tanpa registrasi; chat via healing119.id.

https://www.antaranews.com/berita/5733359/kemenkes-healing119-terima-500-600-kontak-per-hari

### produk
**desain** · dicek 2026-12-11

Keputusan produk tim Narik Waras (NARIK-WARAS-FINAL.md).

Dipakai: Bukan klaim ilmiah; pilihan cara kerja aplikasi yang dicantumkan terang-terangan.
