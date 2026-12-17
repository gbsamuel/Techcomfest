'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * State kecil yang disimpan di HP (localStorage).
 * Sementara dipakai sebelum terhubung ke Supabase; nilai awal dipakai saat render server.
 */
export function useLocal<T>(key: string, initial: T): [T, (v: T) => void, boolean] {
  const [value, setValue] = useState<T>(initial);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem('nw:' + key);
      if (raw !== null) setValue(JSON.parse(raw) as T);
    } catch {
      /* abaikan data rusak */
    }
    setReady(true);
  }, [key]);

  const save = useCallback(
    (v: T) => {
      setValue(v);
      try {
        window.localStorage.setItem('nw:' + key, JSON.stringify(v));
      } catch {
        /* penyimpanan penuh atau diblokir */
      }
    },
    [key]
  );

  return [value, save, ready];
}

/** Detik berjalan, diperbarui tiap detik. */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}
