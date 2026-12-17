'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Cek Mata (dokumen 7.1): kamera depan selama Tes Reaksi, MediaPipe Face Landmarker
 * menghitung PERCLOS = persentase waktu mata tertutup > 80% (glosarium dokumen).
 * Semua diproses di perangkat; tidak ada gambar yang disimpan atau dikirim.
 *
 * Catatan untuk tim (anggota A):
 * - Dokumen meminta Face Landmarker jalan di web worker. Versi ini masih di thread utama.
 * - "Tertutup > 80%" diukur relatif terhadap garis dasar mata terbuka tiap orang (lihat TERPEJAM_REF).
 * - File wasm dan model diambil dari CDN resmi MediaPipe; bisa dipindah ke /public.
 */
const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm';
const MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
// PERCLOS: mata dianggap tertutup bila tertutup > 80% (glosarium dokumen).
const CLOSED_THRESHOLD = 0.8;
// Skor eyeBlink MediaPipe jarang mencapai 1 meski mata terpejam penuh, dan nilai saat mata terbuka
// berbeda tiap wajah/kamera. Jadi "seberapa tertutup" diukur relatif terhadap garis dasar orang itu:
// 0 = skor saat mata terbuka biasa (persentil 20 dari ~10 detik terakhir), 1 = skor TERPEJAM_REF.
// TERPEJAM_REF adalah perkiraan awal, PERLU DIKALIBRASI tim dengan uji lapangan.
const TERPEJAM_REF = 0.55;
const RIWAYAT_FRAME = 150;
const FRAME_INTERVAL_MS = 66; // sekitar 15 gambar per detik

export type EyeStatus = 'off' | 'loading' | 'running' | 'no-face' | 'denied' | 'insecure' | 'error';

interface Landmarker {
  detectForVideo(video: HTMLVideoElement, ts: number): { faceBlendshapes?: { categories: { categoryName: string; score: number }[] }[] };
  close(): void;
}

export function useEyeCheck() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lmRef = useRef<Landmarker | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastRef = useRef(0);
  const counts = useRef({ face: 0, closed: 0 });
  const riwayat = useRef<number[]>([]);
  const [status, setStatus] = useState<EyeStatus>('off');
  const [openness, setOpenness] = useState(1);
  const [perclos, setPerclos] = useState<number | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);

  const stop = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStream(null);
    lmRef.current?.close();
    lmRef.current = null;
  }, []);

  const loop = useCallback(() => {
    const v = videoRef.current;
    const lm = lmRef.current;
    if (!v || !lm) return;
    const now = performance.now();
    if (now - lastRef.current >= FRAME_INTERVAL_MS && v.readyState >= 2) {
      lastRef.current = now;
      const res = lm.detectForVideo(v, now);
      const cats = res.faceBlendshapes?.[0]?.categories;
      if (cats) {
        const l = cats.find((c) => c.categoryName === 'eyeBlinkLeft')?.score ?? 0;
        const r = cats.find((c) => c.categoryName === 'eyeBlinkRight')?.score ?? 0;
        const blink = (l + r) / 2;
        const h = riwayat.current;
        h.push(blink);
        if (h.length > RIWAYAT_FRAME) h.shift();
        const urut = [...h].sort((a, b) => a - b);
        const dasar = urut[Math.floor(urut.length * 0.2)] ?? 0;
        const tertutup = Math.min(1, Math.max(0, (blink - dasar) / Math.max(0.2, TERPEJAM_REF - dasar)));
        counts.current.face += 1;
        if (tertutup >= CLOSED_THRESHOLD) counts.current.closed += 1;
        setOpenness(1 - tertutup);
        setPerclos(Math.round((counts.current.closed / counts.current.face) * 1000) / 10);
        setStatus('running');
      } else {
        setStatus('no-face');
      }
    }
    rafRef.current = requestAnimationFrame(loop);
  }, []);

  const start = useCallback(async () => {
    counts.current = { face: 0, closed: 0 };
    riwayat.current = [];
    setPerclos(null);
    setStatus('loading');
    // Kamera hanya boleh dipakai di alamat https:// atau localhost.
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setStatus('insecure');
      return;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 320, height: 240 }, audio: false });
      streamRef.current = s;
      setStream(s);
      // Video untuk diproses dibuat sendiri, tidak bergantung pada elemen di layar.
      if (!videoRef.current) {
        const el = document.createElement('video');
        el.muted = true;
        el.playsInline = true;
        videoRef.current = el;
      }
      const v = videoRef.current;
      v.srcObject = s;
      await v.play();
      const { FilesetResolver, FaceLandmarker } = await import('@mediapipe/tasks-vision');
      const files = await FilesetResolver.forVisionTasks(WASM_URL);
      const opsi = (delegate: 'GPU' | 'CPU') => ({
        baseOptions: { modelAssetPath: MODEL_URL, delegate },
        runningMode: 'VIDEO' as const,
        numFaces: 1,
        outputFaceBlendshapes: true,
      });
      // Sebagian HP tidak mendukung GPU di browser: coba GPU dulu, lalu CPU.
      lmRef.current = (await FaceLandmarker.createFromOptions(files, opsi('GPU')).catch(() =>
        FaceLandmarker.createFromOptions(files, opsi('CPU'))
      )) as unknown as Landmarker;
      setStatus('running');
      rafRef.current = requestAnimationFrame(loop);
    } catch (e) {
      stop();
      const name = (e as { name?: string })?.name;
      setStatus(name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'error');
    }
  }, [loop, stop]);

  useEffect(() => stop, [stop]);

  return { status, openness, perclos, stream, start, stop, simulated: false as boolean };
}
