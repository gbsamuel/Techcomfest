'use client';

// Notifikasi HP lewat Web Push (muncul walau browser ditutup).
// iPhone: hanya bila situs dipasang ke layar utama (iOS 16.4+).

const STATE_CACHE = 'nw-state';
const STATE_KEY = '/__nw/narik-mulai';

export type PushSiap = 'ok' | 'tidak-didukung' | 'ditolak' | 'belum-diatur' | 'gagal';

function kunciKeBytes(b64: string): Uint8Array {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Simpan sesi narik yang sedang jalan, supaya service worker bisa mengabaikan push dari sesi lama. */
export async function tandaiSesiNarik(mulai: number | null) {
  try {
    if (!('caches' in window)) return;
    const c = await caches.open(STATE_CACHE);
    if (mulai === null) await c.delete(STATE_KEY);
    else await c.put(STATE_KEY, new Response(String(mulai)));
  } catch {
    /* abaikan */
  }
}

export function pushDidukung() {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

/** Minta izin (harus dipanggil dari ketukan), berlangganan, lalu minta server menjadwalkan peringatan simulasi. */
export async function jadwalkanPushSimulasi(mulai: number): Promise<PushSiap> {
  if (!pushDidukung()) return 'tidak-didukung';
  const kunci = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!kunci) return 'belum-diatur';
  const izin = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  if (izin !== 'granted') return 'ditolak';
  try {
    const reg = await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
    const sub =
      (await reg.pushManager.getSubscription()) ??
      (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: kunciKeBytes(kunci) as BufferSource }));
    await tandaiSesiNarik(mulai);
    const res = await fetch('/api/push/narik', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ subscription: sub.toJSON(), mulai }),
      keepalive: true,
    });
    if (res.status === 503) return 'belum-diatur';
    return res.ok ? 'ok' : 'gagal';
  } catch {
    return 'gagal';
  }
}
