# Versi Sam

Folder ini berisi versi web app Narik Waras yang dikerjakan terpisah (repo asal: gbsamuel/Techno, commit da2d768).
Isinya **hanya tambahan**: tidak ada file tim di luar folder ini yang diubah atau dihapus.

Yang ada di versi ini: tampilan baru (identitas hijau/lime, Kawan Waras), Cek Waras 5 langkah (KSS wajah 1–9),
Tes Reaksi + Cek Mata (MediaPipe, 30 detik / 3 menit), Narik dengan lingkar jalan + simulasi 1 menit = 4 jam,
Istirahat Beneran, Pulang Tenang, Lega (Atasi 2 Menit, Jeda Napas, Hubungi keluarga, Healing119),
mode demo tanpa Supabase, dan notifikasi HP lewat Web Push untuk simulasi.

Belum disatukan dengan backend Supabase di repo ini; penyatuan perlu dikerjakan tim.

Menjalankan lokal (dari folder ini): `pnpm install` lalu `pnpm --filter @narik-waras/web dev`.
Deploy Vercel: Root Directory `versi-sam/apps/web`. Kunci VAPID diisi di Vercel, tidak ada di repo.
