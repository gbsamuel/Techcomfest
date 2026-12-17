import { after, NextResponse, type NextRequest } from 'next/server';
import webpush, { type PushSubscription } from 'web-push';

// Web Push untuk SIMULASI Narik (1 menit = 4 jam).
// Server menunggu lalu mengirim peringatan 3,5 jam (detik 52,5) dan 4 jam (detik 60) walau halaman sudah ditutup.
// `after` dijalankan Vercel lewat waitUntil, dibatasi durasi fungsi (Hobby maks. 300 detik).
// Untuk narik sungguhan (jam-jaman) perlu penjadwal + penyimpanan langganan (Supabase + Cron), belum di sini.
export const maxDuration = 90;

const SIM_PERINGATAN_MS = 52_500;
const SIM_BATAS_MS = 60_000;

const TEKS = {
  siap: 'Eh, kamu udah narik 3,5 jam nih dan belum istirahat. Ayo cari tempat buat istirahat dulu.',
  stop: 'Eh, kamu udah narik 4 jam nih dan belum istirahat. Ayo istirahat dulu.',
} as const;

const tidur = (ms: number) => new Promise((r) => setTimeout(r, Math.max(0, ms)));

export async function POST(req: NextRequest) {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) {
    return NextResponse.json({ error: 'push_belum_diatur' }, { status: 503 });
  }

  const body = (await req.json().catch(() => null)) as { subscription?: PushSubscription; mulai?: number } | null;
  const sub = body?.subscription;
  const mulai = Number(body?.mulai);
  const lewat = Date.now() - mulai;
  if (!sub?.endpoint?.startsWith('https://') || !sub.keys?.p256dh || !sub.keys?.auth || !Number.isFinite(mulai) || lewat < -5_000 || lewat > SIM_BATAS_MS) {
    return NextResponse.json({ error: 'data_tidak_valid' }, { status: 400 });
  }

  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'https://narik-waras.vercel.app', pub, priv);
  const kirim = (tahap: keyof typeof TEKS) =>
    webpush
      .sendNotification(sub, JSON.stringify({ title: 'Narik Waras', body: TEKS[tahap], tahap, mulai }), { TTL: 60, urgency: 'high' })
      .catch(() => undefined);

  after(async () => {
    if (Date.now() - mulai < SIM_PERINGATAN_MS) {
      await tidur(mulai + SIM_PERINGATAN_MS - Date.now());
      await kirim('siap');
    }
    await tidur(mulai + SIM_BATAS_MS - Date.now());
    await kirim('stop');
  });

  return NextResponse.json({ ok: true });
}
