# Design System — Narik Waras

Gaya visual: **warm editorial minimalism with Apple-like clarity**, dirancang *mobile-first* (`360px`) agar mudah dibaca dan ditekan di luar ruangan, tetap rapi di layar laptop (`>=1024px`).

---

## 1. Palet Warna & Hasil Cek Kontras (WCAG 2.1 SC 1.4.3)

Target minimum WCAG 2.1 SC 1.4.3 untuk teks normal adalah **4,5:1**. Seluruh pasangan warna di bawah telah dihitung dengan rumus luminansi relatif WCAG 2.1:

| Peran | Warna Teks (Foreground) | Warna Latar (Background) | Rasio Kontras | Status |
|---|---|---|---|---|
| Teks utama di kanvas | `#17231E` | `#FAF7F2` | **15,17:1** | Lolos AAA |
| Teks utama di kartu krem | `#17231E` | `#F4EFE6` | **14,15:1** | Lolos AAA |
| Teks sekunder di kanvas | `#42524B` | `#FAF7F2` | **7,74:1** | Lolos AAA |
| Teks sekunder di kartu krem | `#42524B` | `#F4EFE6` | **7,22:1** | Lolos AAA |
| Teks hero & tombol primary hijau | `#FAF7F2` | `#123B2E` | **11,62:1** | Lolos AAA |
| Teks muted di hero hijau tua | `#D5E2DC` | `#123B2E` | **9,31:1** | Lolos AAA |
| Teks aksen di atas hijau tua | `#F5B83D` | `#123B2E` | **6,98:1** | Lolos AA (AAA besar) |
| Teks di atas tombol aksen kuning | `#123B2E` | `#F5B83D` | **6,98:1** | Lolos AA (AAA besar) |
| Teks di permukaan Lega (biru tenang) | `#163C59` | `#EAF3FA` | **10,25:1** | Lolos AAA |
| Teks tombol primary Lega | `#FAF7F2` | `#1D4F73` | **8,13:1** | Lolos AAA |
| Input / tombol secondary | `#123B2E` | `#FFFFFF` | **12,42:1** | Lolos AAA |

### Warna Khusus Status Indeks Waras
> **Aturan ketat:** Warna hijau/kuning/merah status **hanya** dipakai pada indikator status (seperti `<StatusBadge />`), **tidak** untuk dekorasi, dan **selalu** disertai ikon + label teks.

| Status | Warna Teks | Warna Latar | Rasio Kontras |
|---|---|---|---|
| Hijau (`green` — Siap Narik) | `#134A2E` | `#E7F4EC` | **9,06:1** |
| Kuning (`yellow` — Istirahat Dulu) | `#5E3E02` | `#FDF3DA` | **8,78:1** |
| Merah (`red` — Jangan Berkendara Dulu) | `#7D1B14` | `#FBEAE8` | **8,85:1** |

---

## 2. Tipografi & Ruang
- **Font**: `Plus Jakarta Sans` di-self-host lewat `next/font/local` (`apps/web/src/fonts/plus-jakarta-sans-latin-wght-normal.woff2`).
- **Ukuran teks isi**: minimal `16px` (`1rem`), judul tebal (`font-bold`) dengan `tracking-tight`.
- **Bentuk**: kartu bersudut `24px` (`rounded-3xl`), tombol *pill* (`rounded-full`), bayangan halus (`shadow-sm`), satu tindakan utama per layar.
- **Latar hero/header**: `.bg-hero-grain` menggabungkan gradasi `#164738 -> #123B2E -> #0C2920` dan tekstur *grain* SVG tipis tanpa permintaan jaringan tambahan.

---

## 3. Aksesibilitas & Ramah Lapangan
- **Target sentuh minimal 48×48px** (`min-h-12 min-w-12` di tombol, stepper, tab navigasi bawah, dan tombol tutup sheet/toast).
- **Ikon selalu memiliki label teks** (baik terlihat langsung maupun dengan `aria-label` untuk tombol −/+ dengan label terlihat di sampingnya).
- **`prefers-reduced-motion`**: animasi & transisi dimatikan otomatis di `globals.css` dan `Skeleton` memakai `motion-safe:animate-pulse`.

---

## 4. Daftar Komponen (`packages/ui`)
Semua komponen dibuat sendiri dengan React + Tailwind CSS (tanpa shadcn/ui, DaisyUI, atau UI kit jadi):
- `Button` (`primary` / `secondary` / `ghost`, `tone: default | accent | calm`, `showArrow`)
- `Card` (`cream` / `calm` / `hero` / `surface`)
- `StatusBadge` (`green` / `yellow` / `red`)
- `BigActionButton` (`need_checkin` / `ready_to_ride` / `riding` / `close_day`)
- `Stepper` (`−` / `+`)
- `ScaleSelector` (`mode="kss"` wajah 1–9 dan `mode="mood"` skala 1–5)
- `BottomNav` & `AppShell`
- `Sheet` (bottom sheet di HP / modal di laptop)
- `Accordion`
- `Toast`
- `EmptyState`
- `Skeleton`
- `Companion` (`segar` | `lelah` | `mengantuk` | `minta-pulang` | `tenang`) — membaca berkas dari `apps/web/public/companion/<mood>.svg` (bisa diganti tim dengan ilustrasi final `.svg` atau `.png`).

Pratinjau interaktif seluruh komponen tersedia di rute **`/dev/ui`**.
