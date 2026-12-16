/**
 * Hook Tes Reaksi (PVT-B) — LOGIKA SAJA, tanpa tampilan. B yang mendesain layarnya.
 *
 * Cara pakai (ringkas):
 *   const t = useReactionTest({ onFinish: (r) => simpan(r) });
 *   <button onClick={t.start}>Mulai</button>
 *   <div onPointerDown={t.respond}>          // area ketuk besar
 *     {t.phase === "stimulus" && <Titik />}   // stimulus
 *     {t.phase === "feedback" && <span>{t.lastRtMs} ms</span>}
 *   </div>
 *   Spasi di laptop otomatis dihitung sebagai respons (bisa dimatikan: keyboard: false).
 *
 * Catatan pengukuran:
 * - Waktu stimulus = saat frame berisi stimulus akan digambar (requestAnimationFrame
 *   setelah commit React), diukur dengan performance.now().
 * - Latensi layar & input berbeda antar-perangkat → hasil dibandingkan dengan garis dasar
 *   PER JENIS PERANGKAT (deviceKind), bukan angka mutlak.
 * - Kalau tab/aplikasi berpindah (layar disembunyikan) di tengah tes, tes dibatalkan
 *   (status "interrupted") karena hasilnya tidak bisa dipercaya.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  classifyRt,
  dominantDeviceKind,
  drawIsi,
  drawStimulusPosition,
  type StimulusPosition,
  resolveConfig,
  summarizePvt,
  type DeviceKind,
  type PvtConfig,
  type PvtSummary,
  type PvtTrial,
} from "@narik-waras/models";

/** Frame dianggap tepat waktu bila datang ≤ nilai ini setelah commit (±3 frame di 60 Hz). [teknis] */
const MAX_FRAME_DELAY_MS = 50;

export type ReactionTestStatus = "idle" | "running" | "finished" | "interrupted";
/** waiting = jeda acak (layar kosong) · stimulus = titik tampil · feedback = angka ms tampil */
export type ReactionTestPhase = "waiting" | "stimulus" | "feedback";

export interface ReactionTestResult {
  startedAt: string; // ISO
  durationMs: number; // durasi nyata
  config: PvtConfig;
  trials: PvtTrial[];
  summary: PvtSummary;
  /**
   * Berapa stimulus yang waktunya memakai nilai cadangan karena frame tertunda.
   * Kalau besar (mis. > 10% stimulus), sesi ini sebaiknya tidak dipakai untuk garis dasar.
   */
  timingFallbacks: number;
}

export interface UseReactionTestOptions {
  config?: Partial<PvtConfig>;
  /** Untuk test: sumber angka acak [0,1). Default Math.random. */
  rng?: () => number;
  /** Tombol Spasi dihitung sebagai respons. Default true. */
  keyboard?: boolean;
  onFinish?: (result: ReactionTestResult) => void;
  onInterrupt?: (reason: "hidden") => void;
}

/** Bentuk minimal event yang diterima `respond` (PointerEvent React/DOM atau objek buatan). */
export interface RespondEventLike {
  pointerType?: string;
  preventDefault?: () => void;
}

function toDeviceKind(pointerType: string | undefined): DeviceKind {
  if (pointerType === "touch" || pointerType === "mouse" || pointerType === "pen" || pointerType === "keyboard") {
    return pointerType;
  }
  return "unknown";
}

export function useReactionTest(options: UseReactionTestOptions = {}) {
  const { keyboard = true } = options;

  const [status, setStatus] = useState<ReactionTestStatus>("idle");
  const [phase, setPhase] = useState<ReactionTestPhase>("waiting");
  const [lastRtMs, setLastRtMs] = useState<number | null>(null);
  const [lastWasFalseStart, setLastWasFalseStart] = useState(false);
  const [remainingMs, setRemainingMs] = useState<number>(0);
  const [result, setResult] = useState<ReactionTestResult | null>(null);
  /** Posisi titik (0..1 dalam area ketuk). B memakai ini untuk menempatkan titik. */
  const [stimulusPos, setStimulusPos] = useState<StimulusPosition>({ x: 0.5, y: 0.5 });
  const stimulusPosRef = useRef<StimulusPosition | null>(null);

  // Semua yang dibaca di dalam callback timer disimpan di ref agar tidak basi.
  const cfgRef = useRef<PvtConfig>(resolveConfig(options.config));
  const rngRef = useRef(options.rng ?? Math.random);
  const optsRef = useRef(options);
  optsRef.current = options;

  const statusRef = useRef<ReactionTestStatus>("idle");
  const phaseRef = useRef<ReactionTestPhase>("waiting");
  const trialsRef = useRef<PvtTrial[]>([]);
  const devicesRef = useRef<DeviceKind[]>([]);
  const startPerfRef = useRef(0);
  const startWallRef = useRef("");
  const isiRef = useRef(0);
  const onsetRef = useRef<number | null>(null);
  const timersRef = useRef<{ isi?: number; timeout?: number; feedback?: number; tick?: number; end?: number }>({});
  const rafRef = useRef<number | null>(null);
  const timingFallbacksRef = useRef(0);

  const setPhaseBoth = (p: ReactionTestPhase) => {
    phaseRef.current = p;
    setPhase(p);
  };
  const setStatusBoth = (s: ReactionTestStatus) => {
    statusRef.current = s;
    setStatus(s);
  };

  const clearTimers = useCallback(() => {
    const t = timersRef.current;
    if (t.isi !== undefined) window.clearTimeout(t.isi);
    if (t.timeout !== undefined) window.clearTimeout(t.timeout);
    if (t.feedback !== undefined) window.clearTimeout(t.feedback);
    if (t.tick !== undefined) window.clearInterval(t.tick);
    if (t.end !== undefined) window.clearTimeout(t.end);
    timersRef.current = {};
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
  }, []);

  const finish = useCallback(() => {
    clearTimers();
    const cfg = cfgRef.current;
    const trials = [...trialsRef.current];
    const summary = summarizePvt(trials, dominantDeviceKind(devicesRef.current), cfg);
    const r: ReactionTestResult = {
      startedAt: startWallRef.current,
      durationMs: Math.round(performance.now() - startPerfRef.current),
      config: cfg,
      trials,
      summary,
      timingFallbacks: timingFallbacksRef.current,
    };
    setRemainingMs(0);
    setResult(r);
    setPhaseBoth("waiting");
    setStatusBoth("finished");
    optsRef.current.onFinish?.(r);
  }, [clearTimers]);

  const pushTrial = (rtMs: number | null, outcome: PvtTrial["outcome"], withPos = true) => {
    trialsRef.current.push({
      index: trialsRef.current.length,
      isiMs: isiRef.current,
      rtMs,
      outcome,
      pos: withPos ? stimulusPosRef.current : null,
    });
  };

  // Dideklarasikan dengan ref supaya scheduleNext ↔ showStimulus ↔ handleTimeout bisa saling panggil.
  const scheduleNextRef = useRef<() => void>(() => {});

  const showStimulus = useCallback(() => {
    if (statusRef.current !== "running") return;
    onsetRef.current = null; // diisi useLayoutEffect saat frame stimulus digambar
    const pos = drawStimulusPosition(rngRef.current, cfgRef.current, stimulusPosRef.current);
    stimulusPosRef.current = pos;
    setStimulusPos(pos); // dirender bersamaan dengan fase "stimulus" (satu commit)
    setPhaseBoth("stimulus");
    timersRef.current.timeout = window.setTimeout(() => {
      if (statusRef.current !== "running" || phaseRef.current !== "stimulus") return;
      pushTrial(cfgRef.current.timeoutMs, "timeout");
      setLastWasFalseStart(false);
      setLastRtMs(null);
      scheduleNextRef.current();
    }, cfgRef.current.timeoutMs);
  }, []);

  scheduleNextRef.current = () => {
    const t = timersRef.current;
    if (t.timeout !== undefined) window.clearTimeout(t.timeout);
    if (t.isi !== undefined) window.clearTimeout(t.isi);
    const cfg = cfgRef.current;
    if (performance.now() - startPerfRef.current >= cfg.durationMs) {
      finish();
      return;
    }
    isiRef.current = drawIsi(rngRef.current, cfg);
    setPhaseBoth("waiting");
    t.isi = window.setTimeout(showStimulus, isiRef.current);
  };

  // Catat waktu tampil stimulus.
  // 1) Saat commit React (DOM sudah berisi stimulus) → nilai cadangan, selalu ada.
  // 2) Diperhalus ke waktu frame berikutnya (requestAnimationFrame) bila frame datang
  //    tepat waktu. Kalau browser menunda frame (tab di latar belakang, HP sangat lambat),
  //    nilai cadangan dipakai dan dihitung di `timingFallbacks` agar sesi itu bisa ditandai.
  useLayoutEffect(() => {
    if (phase !== "stimulus") return;
    const committedAt = performance.now();
    onsetRef.current = committedAt;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      if (phaseRef.current !== "stimulus") return;
      const frameAt = performance.now();
      if (frameAt - committedAt <= MAX_FRAME_DELAY_MS) onsetRef.current = frameAt;
      else timingFallbacksRef.current++;
    });
  }, [phase]);

  const start = useCallback(() => {
    if (statusRef.current === "running") return;
    clearTimers();
    cfgRef.current = resolveConfig(optsRef.current.config);
    rngRef.current = optsRef.current.rng ?? Math.random;
    trialsRef.current = [];
    devicesRef.current = [];
    stimulusPosRef.current = null;
    onsetRef.current = null;
    timingFallbacksRef.current = 0;
    setResult(null);
    setLastRtMs(null);
    setLastWasFalseStart(false);
    startPerfRef.current = performance.now();
    startWallRef.current = new Date().toISOString();
    setRemainingMs(cfgRef.current.durationMs);
    setStatusBoth("running");
    timersRef.current.tick = window.setInterval(() => {
      setRemainingMs(Math.max(0, cfgRef.current.durationMs - (performance.now() - startPerfRef.current)));
    }, 250);
    // Tepat di akhir durasi: kalau sedang jeda (belum ada stimulus), selesai sekarang juga.
    // Kalau stimulus sedang tampil / umpan balik, biarkan respons itu selesai dulu.
    timersRef.current.end = window.setTimeout(() => {
      if (statusRef.current === "running" && phaseRef.current === "waiting") finish();
    }, cfgRef.current.durationMs);
    scheduleNextRef.current();
  }, [clearTimers, finish]);

  const respond = useCallback((e?: RespondEventLike) => {
    if (statusRef.current !== "running") return;
    const now = performance.now();
    e?.preventDefault?.();
    devicesRef.current.push(toDeviceKind(e?.pointerType));
    const cfg = cfgRef.current;

    if (phaseRef.current === "waiting") {
      // Menekan sebelum stimulus tampil → false start, jeda diulang.
      pushTrial(null, "false_start", false);
      setLastWasFalseStart(true);
      setLastRtMs(null);
      scheduleNextRef.current();
      return;
    }

    if (phaseRef.current === "stimulus") {
      const t = timersRef.current;
      if (t.timeout !== undefined) window.clearTimeout(t.timeout);
      const onset = onsetRef.current;
      if (onset === null) {
        // Ditekan sebelum frame stimulus sempat digambar → anggap false start.
        pushTrial(0, "false_start");
        setLastWasFalseStart(true);
        setLastRtMs(null);
        scheduleNextRef.current();
        return;
      }
      const rt = Math.round(now - onset);
      const outcome = classifyRt(rt, cfg);
      pushTrial(rt, outcome);
      setLastWasFalseStart(outcome === "false_start");
      setLastRtMs(outcome === "false_start" ? null : rt);
      setPhaseBoth("feedback");
      t.feedback = window.setTimeout(() => scheduleNextRef.current(), cfg.feedbackMs);
    }
    // phase "feedback": abaikan ketukan tambahan.
  }, []);

  const cancel = useCallback(() => {
    clearTimers();
    setStatusBoth("idle");
    setPhaseBoth("waiting");
    setRemainingMs(0);
  }, [clearTimers]);

  // Spasi = respons di laptop.
  useEffect(() => {
    if (!keyboard || status !== "running") return;
    const onKey = (ev: KeyboardEvent) => {
      if (ev.code !== "Space" || ev.repeat) return;
      ev.preventDefault();
      respond({ pointerType: "keyboard" });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [keyboard, status, respond]);

  // Tab disembunyikan di tengah tes → batalkan.
  useEffect(() => {
    if (status !== "running") return;
    const onVis = () => {
      if (document.visibilityState === "hidden" && statusRef.current === "running") {
        clearTimers();
        setStatusBoth("interrupted");
        optsRef.current.onInterrupt?.("hidden");
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [status, clearTimers]);

  // Bersihkan timer saat komponen dilepas.
  useEffect(() => clearTimers, [clearTimers]);

  return {
    status,
    phase,
    /** Waktu reaksi terakhir (ms), untuk umpan balik. null bila false start/timeout. */
    lastRtMs,
    lastWasFalseStart,
    /** Posisi pusat titik, 0..1 dari kiri/atas area ketuk. */
    stimulusPos,
    remainingMs,
    /** 0..1 untuk progress bar. */
    progress: status === "running" ? 1 - remainingMs / cfgRef.current.durationMs : status === "finished" ? 1 : 0,
    result,
    start,
    respond,
    cancel,
  };
}

export type UseReactionTest = ReturnType<typeof useReactionTest>;
