"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { assessEyeFatigue, buildEyeBaseline, FATIGUE_LABEL, GUIDANCE_TEXT, type EyeMetrics } from "@narik-waras/models";
import { useEyeCheck } from "@/lib/cek-mata/useEyeCheck";
import { useTestSession } from "@/lib/cek-mata/test-session";
import { Orb } from "@/components/nw/Orb";
import { saveReaction } from "./actions";

// Cek Mata (opsional): riwayat metrik mata disimpan di perangkat untuk garis dasar pribadi.
// Hanya angka yang disimpan untuk garis dasar.
const EYE_HISTORY_KEY = "nw-eye-history";
const EYE_CALIBRATION_KEY = "nw-eye-calibration";
function loadEyeHistory(): EyeMetrics[] {
  try {
    const v = JSON.parse(localStorage.getItem(EYE_HISTORY_KEY) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function loadCalibration() {
  try {
    return JSON.parse(localStorage.getItem(EYE_CALIBRATION_KEY) ?? "null");
  } catch {
    return null;
  }
}

type Device = "touch" | "pointer";
type Progress = Record<Device, { days: number; doneToday: boolean }>;
type Result = { median: number | null; lapses: number; attempts: number; falseStarts: number; device: Device };
type EyeResult = { id: string; metrics: EyeMetrics; fatigue: ReturnType<typeof assessEyeFatigue> };
type SaveStatus = "saving" | "saved" | "reaction-error" | "eye-error";

const fullDuration = 180_000;
const quickDuration = 30_000;
const responseWindow = 3000;
const lapseThreshold = 355;

export function ReactionTest({ date, progress, needsCheckIn = false }: { date: string; progress: Progress | null; needsCheckIn?: boolean }) {
  const { setResult: setSessionResult } = useTestSession();
  const [phase, setPhase] = useState<"intro" | "run" | "done">("intro");
  const [demo, setDemo] = useState(true);
  const [pakaiKamera, setPakaiKamera] = useState(true);
  const [starting, setStarting] = useState(false);
  const [interrupted, setInterrupted] = useState(false);
  const [now, setNow] = useState(0);
  const [end, setEnd] = useState(0);
  const [targetAt, setTargetAt] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [result, setResult] = useState<Result>();
  const [status, setStatus] = useState<SaveStatus>();
  const [savedToday, setSavedToday] = useState<Partial<Record<Device, boolean>>>({});
  const [eyeResult, setEyeResult] = useState<EyeResult | null>(null);
  const eye = useEyeCheck({ calibration: typeof window === "undefined" ? null : loadCalibration() });
  const { stop: stopEye, preload } = eye;
  const run = useRef({ end: 0, stimulus: 0, reactions: [] as number[], misses: 0, falseStarts: 0, device: "pointer" as Device });
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const clock = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const frame = useRef<number | undefined>(undefined);
  const startPending = useRef(false);

  useEffect(() => {
    if (pakaiKamera) void preload().catch(() => {});
  }, [pakaiKamera, preload]);

  const stopTimers = useCallback(() => {
    clearTimeout(timer.current);
    clearInterval(clock.current);
    if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    run.current.end = 0;
  }, []);

  const interrupt = useCallback(() => {
    startPending.current = false;
    stopTimers();
    stopEye();
    setStarting(false);
    setInterrupted(true);
    setPhase("intro");
  }, [stopEye, stopTimers]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden && run.current.end) interrupt();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      startPending.current = false;
      stopTimers();
    };
  }, [interrupt, stopTimers]);

  async function save(current: Result, eyes: EyeResult | null) {
    if (current.median === null || !progress) return;
    setStatus("saving");
    try {
      const saved = await saveReaction(date, current.device, current.median, current.lapses, current.attempts, current.falseStarts,
        eyes ? { id: eyes.id, metrics: eyes.metrics, fatigueLevel: eyes.fatigue.level } : null);
      if (saved !== "reaction-error") {
        setSavedToday((previous) => ({ ...previous, [current.device]: true }));
      }
      setStatus(saved);
    } catch {
      setStatus("reaction-error");
    }
  }

  function finish() {
    const session = run.current;
    stopTimers();
    const metrics = stopEye();
    const history = metrics ? loadEyeHistory() : [];
    const eyes = metrics ? { id: crypto.randomUUID(), metrics, fatigue: assessEyeFatigue(metrics, buildEyeBaseline(history)) } : null;
    const sorted = session.reactions.toSorted((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    const current = {
      device: session.device,
      median: sorted.length ? Math.max(1, Math.round((sorted[middle] + sorted[Math.floor((sorted.length - 1) / 2)]) / 2)) : null,
      lapses: session.misses + sorted.filter((ms) => ms >= lapseThreshold).length,
      attempts: sorted.length + session.misses,
      falseStarts: session.falseStarts,
    };
    setResult(current);
    setEyeResult(eyes);
    setPhase("done");
    if (current.attempts > 0 || metrics?.perclos != null) {
      setSessionResult({
        date,
        quick: demo,
        medianMs: current.median,
        lapses: current.attempts > 0 ? current.lapses : null,
        perclos: metrics?.perclos ?? null,
      });
    }
    if (demo || current.median === null) return;
    if (metrics) {
      try {
        localStorage.setItem(EYE_HISTORY_KEY, JSON.stringify([...history, metrics].slice(-30)));
      } catch {
        // Ringkasan tetap tersedia ketika penyimpanan browser penuh.
      }
    }
    void save(current, eyes);
  }

  const scheduleTarget = useCallback(function nextTarget() {
    setTargetAt(0);
    timer.current = setTimeout(() => {
      frame.current = requestAnimationFrame(() => {
        const timestamp = performance.now();
        const session = run.current;
        if (timestamp >= session.end) return;
        session.stimulus = timestamp;
        setNow(timestamp);
        setTargetAt(timestamp);
        timer.current = setTimeout(() => {
          if (!session.end) return;
          session.misses++;
          session.stimulus = 0;
          setFeedback("");
          nextTarget();
        }, responseWindow);
      });
    }, 1000 + Math.random() * 3000);
  }, []);

  async function startWithEye() {
    if (startPending.current) return;
    startPending.current = true;
    setStarting(true);
    if (pakaiKamera) await eye.start();
    if (!startPending.current) {
      stopEye();
      return;
    }
    startPending.current = false;
    setStarting(false);
    if (document.hidden) {
      interrupt();
      return;
    }
    const duration = demo ? quickDuration : fullDuration;
    const startedAt = performance.now();
    run.current = { end: startedAt + duration, stimulus: 0, reactions: [], misses: 0, falseStarts: 0,
      device: window.matchMedia("(pointer: coarse)").matches ? "touch" : "pointer" };
    setNow(startedAt);
    setEnd(startedAt + duration);
    setFeedback("");
    setResult(undefined);
    setEyeResult(null);
    setStatus(undefined);
    setInterrupted(false);
    setPhase("run");
    scheduleTarget();
    clock.current = setInterval(() => {
      const timestamp = performance.now();
      setNow(timestamp);
      if (run.current.end && timestamp >= run.current.end) finish();
    }, 50);
  }

  const respond = useCallback((device: Device) => {
    const timestamp = performance.now();
    const session = run.current;
    if (timestamp >= session.end) return;
    if (!session.stimulus) {
      session.falseStarts++;
      setFeedback("Terlalu cepat, tunggu aku muncul");
      return;
    }
    const reaction = Math.min(responseWindow, timestamp - session.stimulus);
    session.device = device;
    session.reactions.push(reaction);
    session.stimulus = 0;
    clearTimeout(timer.current);
    setFeedback(`${Math.round(reaction)} ms`);
    scheduleTarget();
  }, [scheduleTarget]);

  useEffect(() => {
    if (phase !== "run") return;
    function onKey(event: KeyboardEvent) {
      if (event.code !== "Space" || (event.target instanceof HTMLButtonElement && event.target.dataset.testArea !== "true")) return;
      event.preventDefault();
      if (!event.repeat) respond("pointer");
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, respond]);

  const duration = demo ? quickDuration : fullDuration;
  const left = Math.max(0, (end - now) / duration);
  const baseline = progress && result ? progress[result.device] : null;
  const days = baseline && result ? Math.min(7, baseline.days + Number(!baseline.doneToday && Boolean(savedToday[result.device]))) : 0;
  const eyeMessage = eye.status === "running" ? GUIDANCE_TEXT[eye.live.guidance]
    : eye.status === "denied" ? "Izin kamera ditolak. Tes Reaksi tetap jalan."
    : eye.status === "unsupported" || eye.status === "error" ? `${eye.error ?? "Kamera tidak tersedia."} Tes Reaksi tetap jalan.`
    : "Menyiapkan kamera.";

  return (
    <div className={`relative flex min-h-dvh flex-1 flex-col ${phase === "run" ? "nw-brand-panel text-white" : "nw-ambient"}`}>
      <video ref={eye.videoRef} playsInline muted aria-label="Pratinjau kamera Cek Mata"
        className={`absolute bottom-[100px] left-9 z-10 h-14 w-14 -scale-x-100 rounded-full border-2 border-lime object-cover lg:left-[calc(50%-244px)] ${phase === "run" && pakaiKamera && eye.status === "running" ? "" : "invisible"}`} />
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
              <div className="mt-2 grid text-[13px] text-sub">
                <p className={`col-start-1 row-start-1 ${demo ? "" : "invisible"}`} aria-hidden={!demo}>
                  Hasil tes 30 detik tampil sementara di Beranda selama sesi ini.
                </p>
                <p className={`col-start-1 row-start-1 ${demo ? "invisible" : ""}`} aria-hidden={demo}>
                  Hasil tes 3 menit disimpan ke akunmu untuk catatan dasar Tes Reaksi.
                </p>
              </div>
            </div>
          </div>

          {interrupted && <p role="status" className="mt-3 text-sm text-sub">Tes terputus. Mulai lagi saat siap.</p>}
          <div className="flex-1" />
          {!demo && needsCheckIn ? (
            <Link href="/cek-waras" className="nw-btn nw-btn-primary mt-6 h-[56px] text-[17px]">Isi Cek Waras dulu</Link>
          ) : (
          <button type="button" onClick={startWithEye} disabled={starting} className="nw-btn nw-btn-primary mt-6 h-[56px] text-[17px]">
            {starting ? "Menyiapkan kamera…" : "Mulai tes"}
          </button>
          )}
          <Link href="/beranda" className="mt-3 self-center px-4 py-2 text-[15px] font-semibold text-accent">
            Lewati dulu
          </Link>
        </div>
      )}

      {phase === "run" && (
        <div className="flex flex-1 flex-col px-5 pb-8 pt-12 lg:px-[calc(50%-260px)]">
          <div className="h-2 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-label="Sisa waktu tes" aria-valuenow={Math.round(left * 100)}>
            <div className="h-full rounded-full bg-lime" style={{ width: `${left * 100}%` }} />
          </div>
          <p className="mt-3 text-center text-[14px] font-semibold text-white/70">
            {demo ? "Tes 30 detik · " : ""}Ketuk saat aku muncul. Di laptop, tekan spasi.
          </p>
          <button type="button" data-test-area="true" aria-label="Area ketuk"
            onPointerDown={(event) => respond(event.pointerType === "touch" ? "touch" : "pointer")}
            onClick={(event) => { if (event.detail === 0) respond("pointer"); }}
            className="relative mt-6 grid min-h-64 flex-1 touch-manipulation select-none place-items-center rounded-[36px] border border-white/10 bg-white/[.04]">
            {targetAt ? (
              <span className="flex flex-col items-center gap-4">
                <Orb size={150} tone="lime" face="joy" />
                <span className="text-[40px] font-extrabold tabular-nums text-lime">{Math.round(Math.max(0, now - targetAt))}</span>
              </span>
            ) : (
              <span className="flex flex-col items-center gap-3">
                <span className="size-[150px] rounded-full border-[3px] border-dashed border-white/15" />
                <span className="h-12 text-[17px] font-bold text-white/60" aria-live="polite">{feedback}</span>
              </span>
            )}
          </button>
          {pakaiKamera && (
            <div className="nw-glass-dark mt-4 flex min-h-[88px] items-center gap-4 rounded-[22px] p-4">
              <div className="grid size-14 shrink-0 place-items-center">
                {eye.status !== "running" && <Orb size={40} tone="calm" face="neutral" />}
              </div>
              <div className="flex-1">
                <p className="text-[13px] font-semibold text-white/80" role="status">{eyeMessage}</p>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/15" aria-label="Meter mata terbuka">
                  <div className="h-full rounded-full bg-white" style={{ width: `${eye.live.closure === null ? 0 : Math.round((1 - eye.live.closure) * 100)}%` }} />
                </div>
              </div>
            </div>
          )}
          <button type="button" onClick={interrupt} className="mt-4 self-center px-4 py-2 text-[14px] font-semibold text-white/60">Berhenti</button>
        </div>
      )}

      {phase === "done" && result && (
        <div className="nw-anim-in flex flex-1 flex-col px-5 pb-8 pt-14 lg:px-[calc(50%-260px)]">
          <div className="flex justify-center"><Orb size={104} tone="lime" face="content" shadow /></div>
          <h1 className="mt-8 px-1 text-[30px] font-extrabold leading-[1.1] tracking-[-0.035em]">Tes selesai.</h1>
          {demo && <p className="mt-2 px-1 text-sub">Ini hasil tes 30 detik. Pilih 3 menit untuk menambah catatan dasar Tes Reaksi.</p>}
          <div className="nw-glass mt-6 grid grid-cols-3 overflow-hidden rounded-[22px]">
            {[
              { label: "Waktu reaksi", value: result.median === null ? "–" : `${result.median} ms`, note: "nilai tengah" },
              { label: "Telat", value: `${result.lapses}x`, note: "≥ 355 ms atau terlewat" },
              { label: "Mata terpejam", value: eyeResult?.metrics.perclos == null ? "–" : `${Math.round(eyeResult.metrics.perclos * 100)}%`, note: eyeResult?.metrics.perclos == null ? "tidak terbaca" : "PERCLOS" },
            ].map(({ label, value, note }, index) => (
              <div key={label} className={`px-4 py-4 ${index < 2 ? "border-r border-hair" : ""}`}>
                <p className="text-[12px] text-sub">{label}</p>
                <p className="mt-1 text-[20px] font-extrabold tabular-nums">{value}</p>
                <p className="text-[11px] text-faint">{note}</p>
              </div>
            ))}
          </div>
          {eyeResult && <p className="mt-3 px-1 text-sm text-sub">{FATIGUE_LABEL[eyeResult.fatigue.level]}</p>}
          {result.median === null && <p className="mt-3 px-1 text-sm text-sub" role="status">Belum ada respons yang tercatat. Kamu bisa mengulang tes.</p>}
          {!demo && result.median !== null && (
            <div className="mt-3 px-1 text-sm text-sub">
              {!progress && <p role="status">Penyimpanan Tes Reaksi belum aktif. Hasil tersedia di layar ini.</p>}
              {status === "saving" && <p role="status">Menyimpan hasil…</p>}
              {(status === "saved" || status === "eye-error") && <p role="status">Hasil Tes Reaksi tersimpan. Catatan dasar perangkat ini {days}/7 hari.</p>}
              {(status === "reaction-error" || status === "eye-error") && (
                <>
                  <p role="alert">{status === "eye-error" ? "Ringkasan Cek Mata belum tersimpan." : "Hasil Tes Reaksi belum tersimpan."}</p>
                  <button type="button" onClick={() => void save(result, eyeResult)} className="mt-2 font-semibold text-accent underline">Coba simpan lagi</button>
                </>
              )}
            </div>
          )}
          <div className="flex-1" />
          {status === "saving" ? (
            <button type="button" disabled className="nw-btn nw-btn-primary mt-6 h-[56px] text-[17px] opacity-60">Lihat Beranda</button>
          ) : (
            <Link href="/beranda" className="nw-btn nw-btn-primary mt-6 h-[56px] text-[17px]">Lihat Beranda</Link>
          )}
          <button type="button" disabled={status === "saving"} onClick={() => setPhase("intro")} className="mt-3 self-center px-4 py-2 text-[15px] font-semibold text-accent disabled:opacity-60">Ulangi tes</button>
        </div>
      )}
    </div>
  );
}
