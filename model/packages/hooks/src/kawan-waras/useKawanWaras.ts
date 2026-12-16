/**
 * Hook Kawan Waras — LOGIKA SAJA (B yang mendesain layar chat & kartu konfirmasi).
 *
 *   const kw = useKawanWaras();
 *   kw.entries   → riwayat (disimpan di localStorage perangkat)
 *   kw.send(teks)
 *   kw.confirm(i) / kw.cancel(i)   → tombol Simpan / Batal pada kartu entries[i].pending
 *   kw.clear()   → hapus riwayat di perangkat
 *   kw.sending
 *
 * Tampilkan:
 * - entry.crisis   → layar Butuh Bantuan penuh (nomor 112 / Healing119), jangan hanya teks.
 * - entry.link     → tombol ke fitur (butuh_bantuan, atasi_2_menit, jeda_napas, tes_reaksi, jadwal, profil).
 * - entry.basic    → label kecil "Mode dasar" (AI sedang tidak tersedia; jawaban dari aturan lokal).
 * - entry.pending  → kartu: title + lines, tombol Simpan / Ubah / Batal; status "tersimpan"/"batal"/"gagal".
 * - Saat timer narik aktif tanpa Jeda: banner "Pakai saat berhenti ya" (bag. 7.6).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { cancelChat, confirmChat, sendChat, type ChatClientOptions, type ChatEntry } from "./chat-client";

export const CHAT_STORAGE_KEY = "nw-kawan-waras";

function load(key: string): ChatEntry[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function useKawanWaras(options: ChatClientOptions & { storageKey?: string } = {}) {
  const key = options.storageKey ?? CHAT_STORAGE_KEY;
  const [entries, setEntries] = useState<ChatEntry[]>(() => (typeof localStorage === "undefined" ? [] : load(key)));
  const [sending, setSending] = useState(false);
  const ref = useRef(entries);
  ref.current = entries;
  const opts = useRef(options);
  opts.current = options;

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(entries));
    } catch {
      /* penyimpanan penuh/diblokir: chat tetap jalan */
    }
  }, [entries, key]);

  const send = useCallback(async (text: string) => {
    if (!text.trim()) return;
    setSending(true);
    // tampilkan pesan pengguna langsung
    setEntries((h) => [...h, { role: "user", text: text.trim(), at: Date.now() }]);
    try {
      const next = await sendChat(ref.current.slice(0, -1), text, opts.current);
      setEntries(next);
    } finally {
      setSending(false);
    }
  }, []);

  const confirm = useCallback(async (index: number) => {
    setEntries(await confirmChat(ref.current, index, opts.current));
  }, []);
  const cancel = useCallback((index: number) => setEntries((h) => cancelChat(h, index)), []);
  const clear = useCallback(() => {
    setEntries([]);
    try {
      localStorage.removeItem(key);
    } catch {
      /* abaikan */
    }
  }, [key]);

  return { entries, sending, send, confirm, cancel, clear };
}

export type UseKawanWaras = ReturnType<typeof useKawanWaras>;
