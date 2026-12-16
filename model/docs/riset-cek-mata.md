# Riset: deteksi kantuk & mata sayu dari kamera — apa kata jurnal (11 Des 2026)

Pertanyaan: perlukah Cek Mata dilatih dengan dataset supaya mata sayu bisa dinilai sejak hari pertama?
Semua angka di bawah dikutip dari abstrak/teks yang dibaca langsung (PubMed / arXiv).

## Temuan
| # | Sumber | Temuan | Arti untuk Narik Waras |
|---|---|---|---|
| 1 | Ghoddoosian dkk. 2019, *A Realistic Dataset and Baseline Temporal Model for Early Drowsiness Detection* (UTA-RLDD, arXiv 1904.07312) | 60 orang merekam diri dengan **HP/webcam**; label dari peserta sendiri berpedoman KSS (sadar = KSS 1–3, kurang waspada = 6–7, ngantuk = 8–9). Fitur dari EAR: durasi, amplitudo, kecepatan membuka, frekuensi kedip. Model terbaik **65,2%** (3 kelas, uji lintas-orang); penilai manusia **57,8%**. Penulis **menormalkan fitur per orang** memakai sepertiga awal kedipan orang itu saat sadar, karena pola kedip antar-orang berbeda. | Bahkan pembuat dataset paling mirip kondisi kita **tetap butuh garis dasar pribadi**. Melatih model tidak menghilangkan kebutuhan itu → desain garis dasar kita sejalan dengan literatur. |
| 2 | Abe T. 2023, *PERCLOS-based technologies for detecting drowsiness*, Sleep Advances 4(1):zpad006 | PERCLOS (mata > 80% tertutup) salah satu indeks paling tervalidasi, naik saat kurang tidur, malam hari, dll. Tapi **ada kasus PERCLOS tidak berubah** (kantuk sedang, lansia, tugas penerbangan); **belum ada satu indeks yang optimal** untuk kehidupan nyata; disarankan digabung dengan indeks lain. | Cek Mata tepat sebagai **pendukung**, bukan penentu tunggal; Tenaga tetap bertumpu pada KSS & tidur. Klaim "perkiraan". |
| 3 | Schwarz C, Gaspar J, Miller T, Yousefian R. 2019, *The detection of drowsiness using a driver monitoring system*, Traffic Inj Prev 20(sup1):S157–61 | DMS produksi otomotif di simulator (20 orang, ±4 jam malam): membedakan ngantuk ringan vs sedang–berat dengan **AUC 0,897**, tapi **tidak bisa membedakan sedang vs berat**. | Sistem kamera kelas mobil pun belum sempurna; tes kamera HP 3 menit wajar dinyatakan sebagai sinyal pendukung. |
| 4 | Schwarz C, Gaspar J, Yousefian R. 2023, *Multi-sensor driver monitoring for drowsiness prediction*, Traffic Inj Prev 24(sup1):S100–4 | DMS kamera + kendaraan + gelang detak jantung (40 orang, ≥ 16 jam terjaga): akurasi **0,77–0,92**; sinyal fisiologis hanya menambah sedikit. | Gabungan beberapa sinyal (kita: KSS + tidur + PVT + mata) lebih baik dari satu sinyal. |
| 5 | Tsujikawa & PhyoKhaing 2024, *Camera-Position-Robust Drowsiness Estimation*, IEEE EMBC 2024 | Fitur keterbukaan mata **berubah tergantung posisi kamera**; model yang dilatih dari satu posisi melemah di posisi lain. | HP dipegang dengan sudut berbeda-beda → penolak frame miring & garis dasar per perangkat sudah tepat; model dari dataset kamera dasbor bisa tidak cocok. |
| 6 | Suga H, Takushima A. *The aspect ratio of the palpebral fissure as a new blepharoptosis parameter*, J Plast Surg Hand Surg 2022;56(2):111–4 | Rasio tinggi/lebar celah kelopak dipakai mengukur ptosis (kelopak turun): ±29% pada pasien, ±37% setelah operasi (95 pasien). | **Bentuk kelopak bawaan memengaruhi rasio bukaan mata** → ambang mutlak bisa menilai orang yang matanya memang sipit/berkelopak turun sebagai "sayu". Mendukung penilaian relatif terhadap diri sendiri. (Tidak ditemukan paper khusus mata Asia/monolid & EAR — tidak diklaim.) |
| 7 | Dewi dkk. 2022, *Adjusting eye aspect ratio for strong eye blink detection*, PeerJ Comput Sci 8:e943 | EAR termodifikasi dari landmark wajah untuk deteksi kedipan, tahan cahaya, ekspresi, posisi kepala. | Metode kedipan berbasis landmark (yang kita pakai via MediaPipe) lazim dipakai; ini soal deteksi kedipan, bukan penilaian kantuk. |
| 8 | Ingre 2006; Schleicher 2008; Åkerstedt 2010 (sudah di `sumber-ambang.md`) | Durasi kedip & penutupan mata naik saat ngantuk, tetapi **perbedaan antar-orang jauh melebihi efeknya**. | Alasan utama memakai garis dasar pribadi. |

## Kesimpulan
1. **Melatih dengan dataset tidak akan membuat mata sayu bisa dinilai andal di hari pertama.** Dataset paling mirip (UTA-RLDD) mencapai 65,2% untuk 3 kelas *dengan* normalisasi per orang — dan normalisasi itu butuh rekaman orang tersebut saat sadar, yaitu sama dengan garis dasar kita.
2. Desain sekarang (garis dasar pribadi + pencilan Tukey untuk terpejam panjang + Cek Mata hanya pendukung) **sejalan dengan literatur**. Ini bisa disampaikan ke juri dengan rujukan.
3. Dataset tetap berguna **setelah 18 Des** untuk *memvalidasi* fitur kita: hitung PERCLOS, rata-rata ketertutupan, & durasi kedip pada video "sadar" vs "ngantuk" UTA-RLDD dengan normalisasi per orang, uji lintas-orang → angka akurasi yang bisa dilaporkan. Syarat: lisensi UTA-RLDD jelas (belum tercantum di makalah).

## Kalimat untuk juri
"Kami tidak memakai ambang mata sayu yang sama untuk semua orang karena penelitian menunjukkan pola mata sangat berbeda antar-individu (Ingre 2006; Schleicher 2008). Pembuat dataset kantuk berbasis kamera HP pun menormalkan data per orang (Ghoddoosian 2019). Karena itu Cek Mata membandingkan matamu dengan kondisimu sendiri, dan hanya menjadi pendukung — penilaian Tenaga tetap bertumpu pada rasa kantuk & lama tidur."

## Tautan
- UTA-RLDD: https://arxiv.org/abs/1904.07312 · https://sites.google.com/view/utarldd/home
- PERCLOS review: https://doi.org/10.1093/sleepadvances/zpad006
- DMS 2019: https://doi.org/10.1080/15389588.2019.1622005
- Multi-sensor 2023: https://doi.org/10.1080/15389588.2023.2164839
- Camera position 2024: https://doi.org/10.1109/EMBC53108.2024.10781893
- Palpebral fissure 2022: https://doi.org/10.1080/2000656X.2021.1934846
- Modified EAR 2022: https://doi.org/10.7717/peerj-cs.943
