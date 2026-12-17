'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  PVT_B_DURATION_MS,
  PVT_B_LAPSE_MS,
  PVT_B_MAX_ISI_MS,
  PVT_B_MIN_ISI_MS,
  MIN_BASELINE_SAMPLES,
  summarizePvtTrials,
  type DeviceType,
  type PvtTrialInput,
} from '@narik-waras/models';
import { Orb } from '@/components/nw/Orb';
import { useEyeCheck } from '@/components/nw/useEyeCheck';
import { useLocal } from '@/components/nw/useLocal';

// Tes singkat 30 detik (bawaan, atas permintaan tim). PVT-B 3 menit adalah versi yang tervalidasi
// (Basner dkk. 2011), jadi hanya tes lengkap yang dipakai untuk garis dasar dan menghitung Tenaga.
const DEMO_MS = 30_000;
const TIMEOUT_MS = 30_000; // stimulus hilang sendiri bila tidak diketuk

export interface TesHasil {
  at: number;
  demo: boolean;
  deviceType: DeviceType;
  medianRtMs: number;
  lapses: number;
  falseStarts: number;
  perclos: number | null;
  eyeAvailable: boolean;
}

type Phase = 'intro' | 'run' | 'done';

const EYE_TEXT: Record<string, string> = {
  off: 'Cek Mata tidak dipakai',
  loading: 'Menyiapkan kamera…',
  running: 'Mata terbaca',
  'no-face': 'Wajah belum terlihat, dekatkan HP',
  denied: 'Kamera tidak diizinkan. Tes Reaksi tetap jalan.',
  insecure: 'Kamera butuh alamat https://. Tes Reaksi tetap jalan.',
  error: 'Kamera tidak tersedia di sini. Tes Reaksi tetap jalan.',
};

/** Pratinjau kamera kecil (dicerminkan) supaya pengemudi tahu wajahnya terlihat. Tidak direkam. */
function Pratinjau({ stream }: { stream: MediaStream }) {
  return (
    <video
      ref={(el) => {
        if (el && el.srcObject !== stream) {
          el.srcObject = stream;
          void el.play().catch(() => {});
        }
      }}
      autoPlay
      playsInline
      muted
      aria-label="Pratinjau kamera"
      className="h-14 w-14 shrink-0 -scale-x-100 rounded-full border-2 border-lime object-cover"
    />
  );
}

export default function TesReaksiPage() {
  const [phase, setPhase] = useState<Phase>('intro');
  const [pakaiKamera, setPakaiKamera] = useState(true);
  const [demo, setDemo] = useState(true);
  const [show, setShow] = useState(false);
  const [counter, setCounter] = useState(0);
  const [lastRt, setLastRt] = useState<number | null>(null);
  const [early, setEarly] = useState(false);
  const [left, setLeft] = useState(1);
  const [hasil, setHasil] = useLocal<TesHasil | null>('tes-hasil', null);
  const [riwayat, setRiwayat] = useLocal<TesHasil[]>('tes-riwayat', []);
  const eye = useEyeCheck();

  const trials = useRef<PvtTrialInput[]>([]);
  const device = useRef<DeviceType>('touch');
  const t0 = useRef(0);
  const dur = useRef(PVT_B_DURATION_MS);
  const stimAt = useRef<number | null>(null);
  const timer = useRef<number | null>(null);
  const raf = useRef<number | null>(null);
  const tick = useRef<number | null>(null);

  const clearAll = () => {
    if (timer.current) window.clearTimeout(timer.current);
    if (raf.current) cancelAnimationFrame(raf.current);
    if (tick.current) window.clearInterval(tick.current);
    timer.current = raf.current = tick.current = null;
  };

  const finish = useCallback(() => {
    clearAll();
    eye.stop();
    const sum = summarizePvtTrials(trials.current, device.current);
    const h: TesHasil = {
      at: Date.now(),
      demo,
      deviceType: device.current,
      medianRtMs: sum.medianRtMs,
      lapses: sum.lapses,
      falseStarts: sum.falseStarts,
      perclos: eye.status === 'running' || eye.status === 'no-face' ? eye.perclos : null,
      eyeAvailable: eye.perclos !== null,
    };
    setHasil(h);
    if (!demo) setRiwayat([...riwayat, h].slice(-7));
    setShow(false);
    setPhase('done');
  }, [demo, eye, riwayat, setHasil, setRiwayat]);

  const finishRef = useRef(finish);
  finishRef.current = finish;

  const scheduleNext = useCallback(() => {
    const isi = PVT_B_MIN_ISI_MS + Math.random() * (PVT_B_MAX_ISI_MS - PVT_B_MIN_ISI_MS);
    timer.current = window.setTimeout(() => {
      if (performance.now() - t0.current >= dur.current) return finishRef.current();
      stimAt.current = performance.now();
      setShow(true);
      const run = () => {
        if (stimAt.current === null) return;
        const el = performance.now() - stimAt.current;
        setCounter(Math.round(el));
        if (el >= TIMEOUT_MS) {
          trials.current.push({ rtMs: TIMEOUT_MS });
          stimAt.current = null;
          setShow(false);
          scheduleNext();
          return;
        }
        raf.current = requestAnimationFrame(run);
      };
      raf.current = requestAnimationFrame(run);
    }, isi);
  }, []);

  const mulai = () => {
    trials.current = [];
    dur.current = demo ? DEMO_MS : PVT_B_DURATION_MS;
    t0.current = performance.now();
    setLastRt(null);
    setLeft(1);
    setPhase('run');
    if (pakaiKamera) void eye.start();
    tick.current = window.setInterval(() => {
      const sisa = 1 - (performance.now() - t0.current) / dur.current;
      setLeft(Math.max(0, sisa));
      if (sisa <= 0 && stimAt.current === null) finishRef.current();
    }, 200);
    scheduleNext();
  };

  const respon = (type: DeviceType) => {
    if (phase !== 'run') return;
    device.current = type;
    const now = performance.now();
    if (stimAt.current !== null) {
      const rt = now - stimAt.current;
      trials.current.push({ rtMs: Math.round(rt) });
      stimAt.current = null;
      if (raf.current) cancelAnimationFrame(raf.current);
      setShow(false);
      setLastRt(Math.round(rt));
      if (now - t0.current >= dur.current) return finishRef.current();
      scheduleNext();
    } else {
      // Ketuk sebelum karakter muncul: dihitung false start, jeda diulang.
      trials.current.push({ rtMs: 0, premature: true });
      setEarly(true);
      window.setTimeout(() => setEarly(false), 700);
      if (timer.current) window.clearTimeout(timer.current);
      scheduleNext();
    }
  };

  useEffect(() => {
    if (phase !== 'run') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        respon('keyboard');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  useEffect(() => () => clearAll(), []);

  const baselineCount = riwayat.filter((r) => !r.demo).length;

  return (
    <div className={`flex min-h-dvh flex-1 flex-col ${phase === 'run' ? 'nw-brand-panel text-white' : 'nw-ambient'}`}>

      {phase === 'intro' && (
        <div className="nw-anim-in flex flex-1 flex-col px-5 pb-8 pt-14 lg:px-[calc(50%-260px)]">
          <Link href="/beranda" aria-label="Tutup" className="nw-press nw-glass grid h-10 w-10 place-items-center rounded-full">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </Link>
          <div className="mt-8 flex justify-center">
            <Orb size={104} tone="ok" face="neutral" shadow style={{ animation: 'nw-float 3s ease-in-out infinite alternate' }} />
          </div>
          <h1 className="mt-8 px-1 text-[30px] font-extrabold leading-[1.1] tracking-[-0.035em]">Tes Reaksi + Cek Mata</h1>
          <p className="mt-3 px-1 text-[16px] leading-[1.55] text-ink-2">
            Ketuk layar secepatnya setiap kali aku muncul. Sambil itu kamera melihat seberapa sering matamu terpejam.
          </p>

          <div className="nw-glass mt-6 flex flex-col overflow-hidden rounded-[22px]">
            <label className="flex min-h-[64px] cursor-pointer items-center gap-4 border-b border-hair px-5">
              <span className="flex-1">
                <span className="block text-[16px] font-bold">Pakai kamera untuk Cek Mata</span>
                <span className="block text-[13px] text-sub">Diproses di HP ini. Tidak ada gambar disimpan atau dikirim.</span>
              </span>
              <input type="checkbox" checked={pakaiKamera} onChange={(e) => setPakaiKamera(e.target.checked)} className="h-6 w-6 accent-[#123B2E]" />
            </label>
            <div className="px-5 py-4">
              <p className="text-[16px] font-bold">Lama tes</p>
              <div className="mt-3 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Lama tes">
                {[
                  { v: true, judul: '30 detik', ket: 'Cepat' },
                  { v: false, judul: '3 menit', ket: 'Lebih akurat' },
                ].map((o) => (
                  <button
                    key={o.judul}
                    type="button"
                    role="radio"
                    aria-checked={demo === o.v}
                    onClick={() => setDemo(o.v)}
                    className={`nw-press rounded-2xl px-4 py-3 text-left ${demo === o.v ? 'bg-brand text-white' : 'bg-black/[.04]'}`}
                  >
                    <span className="block text-[17px] font-extrabold">{o.judul}</span>
                    <span className={`block text-[13px] ${demo === o.v ? 'text-lime' : 'text-sub'}`}>{o.ket}</span>
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[13px] text-sub">
                {demo ? 'Hasil tes 30 detik cuma untuk lihat kondisi sekarang, belum dipakai menghitung Tenaga.' : 'Tes 3 menit dipakai untuk garis dasar dan menghitung Tenaga.'}
              </p>
            </div>
          </div>

          <div className="flex-1" />
          <button type="button" onClick={mulai} className="nw-btn nw-btn-primary mt-6 h-[56px] text-[17px]">
            Mulai tes
          </button>
          <Link href="/beranda" className="mt-3 self-center px-4 py-2 text-[15px] font-semibold text-accent">
            Lewati dulu
          </Link>
        </div>
      )}

      {phase === 'run' && (
        <div className="flex flex-1 flex-col px-5 pb-8 pt-12 lg:px-[calc(50%-260px)]">
          <div className="h-2 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-label="Sisa waktu tes" aria-valuenow={Math.round(left * 100)}>
            <div className="h-full rounded-full bg-lime" style={{ width: `${left * 100}%` }} />
          </div>
          <p className="mt-3 text-center text-[14px] font-semibold text-white/70">
            {demo ? 'Tes 30 detik · ' : ''}Ketuk saat aku muncul. Di laptop, tekan spasi.
          </p>

          <button
            type="button"
            aria-label="Area ketuk"
            onPointerDown={(e) => respon(e.pointerType === 'mouse' ? 'mouse' : 'touch')}
            className="relative mt-6 grid flex-1 touch-manipulation select-none place-items-center rounded-[36px] border border-white/10 bg-white/[.04]"
          >
            {show ? (
              <span className="flex flex-col items-center gap-4">
                <Orb size={150} tone="lime" face="joy" />
                <span className="text-[40px] font-extrabold tabular-nums text-lime">{counter}</span>
              </span>
            ) : (
              <span className="flex flex-col items-center gap-3">
                <span className="h-[150px] w-[150px] rounded-full border-[3px] border-dashed border-white/15" />
                <span className="h-[48px] text-[17px] font-bold text-white/60" aria-live="polite">
                  {early ? 'Terlalu cepat, tunggu aku muncul' : lastRt !== null ? `${lastRt} ms` : ''}
                </span>
              </span>
            )}
          </button>

          {pakaiKamera && (
            <div className="nw-glass-dark mt-4 flex items-center gap-4 rounded-[22px] p-4">
              {eye.stream ? <Pratinjau stream={eye.stream} /> : <Orb size={40} tone="calm" face={eye.openness < 0.2 ? 'calm' : 'neutral'} />}
              <div className="flex-1">
                <p className="text-[13px] font-semibold text-white/80">{eye.simulated && eye.status === 'running' ? 'Simulasi meter mata, bukan kamera asli' : EYE_TEXT[eye.status]}</p>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/15" aria-label="Meter mata terbuka">
                  <div className="h-full rounded-full bg-white transition-[width] duration-100" style={{ width: `${Math.round(eye.openness * 100)}%` }} />
                </div>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-white/50">Terpejam</p>
                <p className="text-[17px] font-bold tabular-nums">{eye.perclos !== null ? `${eye.perclos}%` : '–'}</p>
              </div>
            </div>
          )}

          <button type="button" onClick={finish} className="mt-4 self-center px-4 py-2 text-[14px] font-semibold text-white/60">
            Berhenti
          </button>
        </div>
      )}

      {phase === 'done' && hasil && (
        <div className="nw-anim-in flex flex-1 flex-col px-5 pb-8 pt-14 lg:px-[calc(50%-260px)]">
          <div className="flex justify-center">
            <Orb size={104} tone="lime" face="content" shadow />
          </div>
          <h1 className="mt-8 px-1 text-[30px] font-extrabold leading-[1.1] tracking-[-0.035em]">Tes selesai.</h1>
          <p className="mt-2 px-1 text-[16px] leading-[1.5] text-sub">
            {hasil.demo ? 'Ini hasil tes 30 detik, belum dipakai menghitung Tenaga. Pilih 3 menit kalau mau ikut dihitung.' : `Garis dasarmu terbentuk setelah ${MIN_BASELINE_SAMPLES} kali tes (sekarang ${Math.min(baselineCount, MIN_BASELINE_SAMPLES)}). Setelah itu hasil tes ikut menentukan Tenaga.`}
          </p>
          <div className="nw-glass mt-6 grid grid-cols-3 overflow-hidden rounded-[22px]">
            {[
              { l: 'Waktu reaksi', v: hasil.medianRtMs ? `${hasil.medianRtMs} ms` : '–', n: 'nilai tengah' },
              { l: 'Telat', v: `${hasil.lapses}×`, n: `≥ ${PVT_B_LAPSE_MS} ms` },
              { l: 'Mata terpejam', v: hasil.perclos !== null ? `${hasil.perclos}%` : '–', n: hasil.perclos === null ? 'tanpa kamera' : eye.simulated ? 'simulasi' : 'PERCLOS' },
            ].map((x, i) => (
              <div key={x.l} className={`px-4 py-4 ${i < 2 ? 'border-r border-hair' : ''}`}>
                <p className="text-[12px] text-sub">{x.l}</p>
                <p className="mt-1 text-[20px] font-extrabold tracking-[-0.02em] tabular-nums">{x.v}</p>
                <p className="text-[11px] text-faint">{x.n}</p>
              </div>
            ))}
          </div>
          <div className="flex-1" />
          <Link href="/beranda" className="nw-btn nw-btn-primary mt-6 h-[56px] text-[17px]">
            Lihat Beranda
          </Link>
          <button type="button" onClick={() => setPhase('intro')} className="mt-3 self-center px-4 py-2 text-[15px] font-semibold text-accent">
            Ulangi tes
          </button>
        </div>
      )}
    </div>
  );
}
