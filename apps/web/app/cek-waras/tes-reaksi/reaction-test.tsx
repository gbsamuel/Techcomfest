"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { assessEyeFatigue, buildEyeBaseline, FATIGUE_LABEL, GUIDANCE_TEXT, type EyeMetrics } from "@narik-waras/models";
import { useEyeCheck } from "@/lib/cek-mata/useEyeCheck";
import { saveReaction } from "./actions";

// Cek Mata (opsional): riwayat metrik mata disimpan di perangkat untuk garis dasar pribadi.
// Hanya angka — tidak ada gambar yang disimpan atau dikirim. Tabel eye_metrics di Supabase belum ada.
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
type Result = { median: number; lapses: number; attempts: number; falseStarts: number };
type Progress = Record<Device, { days: number; doneToday: boolean }>;

const duration = 180_000;
const responseWindow = 3000;
const button = "min-h-12 rounded-xl bg-teal-900 px-5 py-3 font-semibold text-white hover:bg-teal-800 disabled:opacity-60";

export function ReactionTest({ date, progress }: { date: string; progress: Progress | null }) {
  const [phase, setPhase] = useState<"idle" | "waiting" | "target" | "finished" | "interrupted">("idle");
  const [seconds, setSeconds] = useState(180);
  const [result, setResult] = useState<Result>();
  const [device, setDevice] = useState<Device>("pointer");
  const [status, setStatus] = useState<"saving" | "saved" | "error">();
  const run = useRef({ end: 0, stimulus: 0, reactions: [] as number[], misses: 0, falseStarts: 0 });
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const clock = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const [useCamera, setUseCamera] = useState(false);
  const [eyeResult, setEyeResult] = useState<{ metrics: EyeMetrics; history: EyeMetrics[] } | null>(null);
  const eye = useEyeCheck({ calibration: typeof window === "undefined" ? null : loadCalibration() });
  const eyeStop = eye.stop;

  // Muat model lebih awal hanya bila pengemudi memilih memakai kamera.
  useEffect(() => {
    if (useCamera) eye.preload().catch(() => {});
  }, [useCamera, eye]);

  // Tes selesai / terputus → hentikan kamera & nilai mata. Garis dasar = sesi SEBELUM sesi ini.
  // Sesi yang terputus tidak masuk riwayat (tidak lengkap).
  const finishEye = useCallback(
    (saveToHistory: boolean) => {
      const metrics = eyeStop();
      if (!metrics) return;
      const history = loadEyeHistory();
      setEyeResult({ metrics, history });
      if (!saveToHistory) return;
      try {
        localStorage.setItem(EYE_HISTORY_KEY, JSON.stringify([...history, metrics].slice(-30)));
      } catch {
        /* penyimpanan penuh: hasil tetap tampil */
      }
    },
    [eyeStop],
  );

  function stopTimers() {
    clearTimeout(timer.current);
    clearInterval(clock.current);
    run.current.end = 0;
  }

  useEffect(() => {
    const interrupt = () => {
      if (document.hidden && run.current.end) {
        stopTimers();
        finishEye(false);
        setPhase("interrupted");
      }
    };
    document.addEventListener("visibilitychange", interrupt);
    return () => {
      document.removeEventListener("visibilitychange", interrupt);
      stopTimers();
    };
  }, [finishEye]);

  function scheduleTarget() {
    setPhase("waiting");
    timer.current = setTimeout(() => {
      if (performance.now() >= run.current.end) return;
      requestAnimationFrame(() => {
        if (performance.now() >= run.current.end) return;
        run.current.stimulus = performance.now();
        setPhase("target");
        timer.current = setTimeout(() => {
          run.current.misses++;
          run.current.stimulus = 0;
          scheduleTarget();
        }, responseWindow);
      });
    }, 1000 + Math.random() * 3000);
  }

  async function startWithEye() {
    setEyeResult(null);
    if (useCamera) await eye.start(); // kamera ditolak / tidak ada → Tes Reaksi tetap jalan
    start();
  }

  function start() {
    setDevice(window.matchMedia("(pointer: coarse)").matches ? "touch" : "pointer");
    run.current = { end: performance.now() + duration, stimulus: 0, reactions: [], misses: 0, falseStarts: 0 };
    setSeconds(180);
    setResult(undefined);
    setStatus(undefined);
    scheduleTarget();
    clock.current = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((run.current.end - performance.now()) / 1000));
      setSeconds(remaining);
      if (remaining) return;

      stopTimers();
      finishEye(true);
      const { reactions, misses, falseStarts } = run.current;
      const sorted = reactions.toSorted((a, b) => a - b);
      if (sorted.length) {
        const middle = Math.floor(sorted.length / 2);
        const median = (sorted[middle] + sorted[Math.floor((sorted.length - 1) / 2)]) / 2;
        setResult({
          median: Math.max(1, Math.round(median)),
          lapses: misses + sorted.filter((ms) => ms >= 355).length,
          attempts: sorted.length + misses,
          falseStarts,
        });
      }
      setPhase("finished");
    }, 100);
  }

  function respond() {
    const now = performance.now();
    if (now >= run.current.end) return;
    if (!run.current.stimulus) {
      run.current.falseStarts++;
      return;
    }

    run.current.reactions.push(Math.min(responseWindow, now - run.current.stimulus));
    run.current.stimulus = 0;
    clearTimeout(timer.current);
    scheduleTarget();
  }

  async function save() {
    if (!result || !progress) return;
    setStatus("saving");
    try {
      const saved = await saveReaction(date, device, result.median, result.lapses, result.attempts, result.falseStarts);
      setStatus(saved ? "saved" : "error");
    } catch {
      setStatus("error");
    }
  }

  const withEye = (content: ReactNode) => (
    <div className="grid gap-4">
      {useCamera && (
        <div className="flex items-center gap-3 text-sm">
          <video ref={eye.videoRef} playsInline muted className="h-14 w-20 shrink-0 rounded-lg bg-[#143e36] object-cover" aria-label="Pratinjau kamera Cek Mata" />
          <p role="status">
            {eye.status === "running"
              ? GUIDANCE_TEXT[eye.live.guidance]
              : eye.status === "denied"
                ? "Izin kamera ditolak. Tes Reaksi tetap jalan tanpa Cek Mata."
                : eye.status === "unsupported" || eye.status === "error"
                  ? `Kamera tidak bisa dipakai${eye.error ? `: ${eye.error}` : ""}. Tes Reaksi tetap jalan.`
                  : "Cek Mata siap. Gambar diproses di HP-mu dan tidak disimpan atau dikirim."}
          </p>
        </div>
      )}
      {content}
    </div>
  );

  if (phase === "waiting" || phase === "target") {
    return withEye(
      <div className="grid gap-4">
        <p className="tabular-nums">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")} tersisa</p>
        <button onClick={respond} className="grid min-h-64 touch-manipulation place-items-center rounded-3xl bg-[#143e36] text-white" aria-label="Area respons tes">
          {phase === "target" ? <span className="size-16 rounded-full bg-amber-300" /> : "Tunggu titik muncul"}
        </button>
        <button className="w-fit py-2 underline" onClick={() => {
          stopTimers();
          finishEye(false);
          setPhase("interrupted");
        }}>Batalkan tes</button>
      </div>
    );
  }

  const fatigue = eyeResult ? assessEyeFatigue(eyeResult.metrics, buildEyeBaseline(eyeResult.history)) : null;
  // Tidak pernah hijau: Cek Mata hanya boleh menaikkan kewaspadaan (NARIK-WARAS-FINAL.md bag. 7.1).
  const eyeCard = fatigue && (
    <section className={`grid gap-1 rounded-2xl border p-4 ${fatigue.level === "lelah" ? "border-red-300 bg-red-50" : fatigue.level === "agak_lelah" ? "border-amber-300 bg-amber-50" : "border-stone-200 bg-stone-50"}`} aria-label="Hasil Cek Mata">
      <h2 className="font-semibold">{FATIGUE_LABEL[fatigue.level]}</h2>
      {fatigue.reasons.length > 0 && (
        <ul className="list-disc pl-5 text-sm">
          {fatigue.reasons.map((r) => <li key={r}>{r}</li>)}
        </ul>
      )}
      {fatigue.info.length > 0 && <p className="text-sm opacity-80">Info (tidak menentukan hasil): {fatigue.info.join(" · ")}</p>}
      {fatigue.note && <p className="text-sm">{fatigue.note}</p>}
    </section>
  );

  if (phase === "finished" && result) {
    const days = progress && Math.min(7, progress[device].days + Number(!progress[device].doneToday));
    return withEye(
      <div className="grid gap-4">
        {eyeCard}
        <dl className="grid grid-cols-2 gap-3">
          <div><dt>Median waktu reaksi</dt><dd className="font-semibold">{result.median} ms</dd></div>
          <div><dt>Respons lambat atau terlewat</dt><dd className="font-semibold">{result.lapses} dari {result.attempts}</dd></div>
        </dl>
        {!progress ? (
          <>
            <p role="status">Hasil hanya tersedia di layar ini. Penyimpanan Tes Reaksi belum aktif.</p>
            <Link href="/cek-waras" className="w-fit py-2 font-semibold underline">Kembali ke Cek Waras</Link>
          </>
        ) : status === "saved" ? (
          <>
            <p role="status">Hasil tersimpan. Catatan dasar perangkat ini {days}/7 hari.</p>
            <Link href="/cek-waras" className="w-fit py-2 font-semibold underline">Kembali ke Cek Waras</Link>
          </>
        ) : (
          <>
            <p className="text-sm">Simpan ringkasan ini ke akunmu untuk catatan dasar Tes Reaksi.</p>
            {status === "error" && <p role="alert">Hasil belum tersimpan. Coba lagi selama tanggal Cek Waras masih sama.</p>}
            <button className={button} onClick={save} disabled={status === "saving"}>{status === "saving" ? "Menyimpan…" : "Simpan hasil tes"}</button>
          </>
        )}
      </div>
    );
  }

  return withEye(
    <div className="grid gap-4">
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={useCamera} onChange={(e) => setUseCamera(e.target.checked)} />
        <span>Pakai Cek Mata (kamera depan) selama tes untuk melihat tanda lelah dari mata. Opsional.</span>
      </label>
      {eyeCard}
      <p>Ketuk area tes secepatnya saat titik muncul. Tes berlangsung 3 menit. Mulai saat kamu sudah berhenti dan bisa fokus.</p>
      {progress ? (
        <p className="text-sm">Catatan dasar · layar sentuh {progress.touch.days}/7 hari · mouse {progress.pointer.days}/7 hari</p>
      ) : (
        <p className="text-sm">Penyimpanan Tes Reaksi belum aktif. Kamu bisa mencoba tes dan melihat hasilnya di layar ini.</p>
      )}
      {phase === "interrupted" && <p role="status">Tes terputus. Mulai lagi saat siap.</p>}
      {phase === "finished" && <p role="status">Belum ada respons yang tercatat. Kamu bisa mengulang tes.</p>}
      <button className={button} onClick={startWithEye}>Mulai Tes Reaksi</button>
    </div>
  );
}
