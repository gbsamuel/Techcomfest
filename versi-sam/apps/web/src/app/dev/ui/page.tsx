'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Accordion,
  BigActionButton,
  BottomNav,
  Button,
  Card,
  Companion,
  DRIVER_NAV_ITEMS,
  EmptyState,
  ScaleSelector,
  Sheet,
  Skeleton,
  StatusBadge,
  Stepper,
  Toast,
  type CompanionMood,
  type DriverActionPhase,
} from '@narik-waras/ui';

const PHASES: DriverActionPhase[] = [
  'need_checkin',
  'ready_to_ride',
  'riding',
  'close_day',
];

const MOODS: CompanionMood[] = [
  'segar',
  'lelah',
  'mengantuk',
  'minta-pulang',
  'tenang',
];

export default function DevUiShowcasePage() {
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [orders, setOrders] = useState(8);
  const [kss, setKss] = useState<number | null>(3);
  const [mood, setMood] = useState<number | null>(2);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [toastOpen, setToastOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#FAF7F2] pb-20 text-[#17231E]">
      <header className="bg-hero-grain px-6 py-10 text-[#FAF7F2]">
        <div className="mx-auto max-w-4xl">
          <Link
            href="/"
            className="inline-flex min-h-12 items-center text-sm font-semibold text-[#F5B83D] underline-offset-4 hover:underline"
          >
            ← Kembali ke Beranda Publik
          </Link>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">
            Design System & Komponen UI Narik Waras
          </h1>
          <p className="mt-2 text-base text-[#D5E2DC]">
            Warm editorial minimalism · Target sentuh ≥ 48px · Kontras ≥ 4,5:1 · Tanpa UI kit pihak ketiga.
          </p>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-10 px-4 py-8 sm:px-6">
        {/* 1. Palet & Card */}
        <section className="space-y-4">
          <h2 className="text-2xl font-bold tracking-tight text-[#123B2E]">
            1. Card & Palet Warna
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            <Card variant="hero">
              <p className="text-xs font-bold uppercase tracking-wide text-[#F5B83D]">
                Hero / Utama (#123B2E)
              </p>
              <p className="mt-2 text-lg font-bold">Gradasi + Grain Tipis</p>
              <p className="mt-1 text-base text-[#D5E2DC]">
                Dipakai di header dan kartu utama.
              </p>
            </Card>

            <Card variant="cream">
              <p className="text-xs font-bold uppercase tracking-wide text-[#42524B]">
                Kartu Krem (#F4EFE6)
              </p>
              <p className="mt-2 text-lg font-bold text-[#123B2E]">
                Permukaan Hangat
              </p>
              <p className="mt-1 text-base text-[#42524B]">
                Sudut 24px, bayangan halus, teks minimal 16px.
              </p>
            </Card>

            <Card variant="calm">
              <p className="text-xs font-bold uppercase tracking-wide text-[#163C59]">
                Bagian Lega (Biru Tenang)
              </p>
              <p className="mt-2 text-lg font-bold">Ruang Menenangkan</p>
              <p className="mt-1 text-base">
                Khusus Radar Stres, Jeda Napas, dan Atasi 2 Menit.
              </p>
            </Card>
          </div>
        </section>

        {/* 2. Button */}
        <section className="space-y-4">
          <h2 className="text-2xl font-bold tracking-tight text-[#123B2E]">
            2. Button (Primary, Secondary, Ghost)
          </h2>
          <Card variant="cream" className="flex flex-wrap gap-3">
            <Button variant="primary" showArrow>
              Primary Hijau
            </Button>
            <Button variant="primary" tone="accent" showArrow>
              Primary Aksen
            </Button>
            <Button variant="primary" tone="calm" showArrow>
              Primary Lega
            </Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="secondary" tone="calm">
              Secondary Lega
            </Button>
            <Button variant="ghost">Ghost</Button>
          </Card>
        </section>

        {/* 3. StatusBadge & BigActionButton */}
        <section className="space-y-4">
          <h2 className="text-2xl font-bold tracking-tight text-[#123B2E]">
            3. StatusBadge & BigActionButton
          </h2>
          <Card variant="cream" className="space-y-5">
            <div>
              <p className="mb-2 text-sm font-semibold text-[#42524B]">
                Status Indeks Waras (hanya untuk status, selalu dengan teks + ikon):
              </p>
              <div className="flex flex-wrap gap-3">
                <StatusBadge status="green" />
                <StatusBadge status="yellow" />
                <StatusBadge status="red" />
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-sm font-semibold text-[#42524B]">
                BigActionButton (ketuk untuk melihat pergantian status):
              </p>
              <BigActionButton
                phase={PHASES[phaseIdx]}
                onClick={() => setPhaseIdx((prev) => (prev + 1) % PHASES.length)}
              />
            </div>
          </Card>
        </section>

        {/* 4. Companion */}
        <section className="space-y-4">
          <h2 className="text-2xl font-bold tracking-tight text-[#123B2E]">
            4. Karakter Pendamping (&lt;Companion /&gt;)
          </h2>
          <Card variant="cream">
            <div className="grid grid-cols-2 gap-6 sm:grid-cols-5">
              {MOODS.map((m) => (
                <Companion key={m} mood={m} size="md" />
              ))}
            </div>
          </Card>
        </section>

        {/* 5. Stepper & ScaleSelector */}
        <section className="space-y-4">
          <h2 className="text-2xl font-bold tracking-tight text-[#123B2E]">
            5. Stepper & ScaleSelector
          </h2>
          <Card variant="cream" className="space-y-6">
            <Stepper
              label="Jumlah order blok ini"
              unit="order"
              value={orders}
              min={0}
              max={60}
              onChange={setOrders}
            />

            <ScaleSelector
              mode="mood"
              value={mood}
              onChange={setMood}
            />

            <ScaleSelector
              mode="kss"
              value={kss}
              onChange={setKss}
            />
          </Card>
        </section>

        {/* 6. Sheet, Toast, Accordion */}
        <section className="space-y-4">
          <h2 className="text-2xl font-bold tracking-tight text-[#123B2E]">
            6. Sheet/Modal, Toast & Accordion
          </h2>
          <Card variant="cream" className="space-y-5">
            <div className="flex flex-wrap gap-3">
              <Button variant="primary" onClick={() => setSheetOpen(true)}>
                Buka Sheet / Modal
              </Button>
              <Button variant="secondary" onClick={() => setToastOpen(true)}>
                Tampilkan Toast
              </Button>
            </div>

            {toastOpen && (
              <Toast
                tone="info"
                message="Perubahan tersimpan"
                detail="Jadwal besok diperbarui berdasarkan kondisi pagimu."
                onDismiss={() => setToastOpen(false)}
              />
            )}

            <div className="space-y-2">
              <Toast tone="warning" message="Contoh pengingat status kuning (contoh)" />
              <Toast tone="calm" message="Contoh pesan mode Lega (contoh)" />
            </div>

            <Accordion
              defaultOpenId="privasi-1"
              items={[
                {
                  id: 'privasi-1',
                  title: 'Apakah foto wajahku disimpan?',
                  content:
                    'Tidak. Cek Mata berjalan langsung di browser perangkatmu dan hanya mengirim angka metrik mata, tanpa gambar maupun video.',
                },
                {
                  id: 'privasi-2',
                  title: 'Apakah aplikasi aktif saat aku berkendara?',
                  content:
                    'Tidak. Narik Waras diam selama kamu di jalan, dan notifikasi hanya memberi tahu tanpa pertanyaan atau tombol aksi.',
                },
              ]}
            />
          </Card>
        </section>

        {/* 7. BottomNav, EmptyState & Skeleton */}
        <section className="space-y-4">
          <h2 className="text-2xl font-bold tracking-tight text-[#123B2E]">
            7. BottomNav, EmptyState & Skeleton
          </h2>
          <div className="space-y-4">
            <Card variant="cream" className="space-y-3">
              <p className="text-sm font-semibold text-[#42524B]">
                Pratinjau BottomNav (otomatis menempel di bawah pada layar HP &lt; 1024px):
              </p>
              <BottomNav
                items={DRIVER_NAV_ITEMS}
                currentPath="/beranda"
                fixed={false}
              />
            </Card>

            <EmptyState
              title="Belum ada jadwal minggu ini"
              description="Lakukan Cek Waras pagi ini atau catat narik pertamamu untuk melihat pola jam ramai pribadi."
              action={
                <Button variant="primary" tone="accent" showArrow>
                  Mulai Cek Waras
                </Button>
              }
            />

            <Card variant="cream" className="space-y-3">
              <p className="text-sm font-semibold text-[#42524B]">Skeleton (menghormati prefers-reduced-motion):</p>
              <Skeleton className="h-6 w-1/3" />
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-14 w-full" />
            </Card>
          </div>
        </section>
      </main>

      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title="Konfirmasi Jam Kerja"
        description="Contoh tampilan bottom sheet di HP / modal di laptop."
      >
        <div className="space-y-4">
          <p className="text-base text-[#2C3A34]">
            Tadi mulai jam 06.00, selesai jam 16.30, benar?
          </p>
          <div className="flex flex-wrap gap-3">
            <Button variant="primary" tone="accent" onClick={() => setSheetOpen(false)}>
              Benar
            </Button>
            <Button variant="secondary" onClick={() => setSheetOpen(false)}>
              Ubah
            </Button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}
