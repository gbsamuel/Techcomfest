'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { detectCrisisText } from '@narik-waras/models';
import { Orb } from '@/components/nw/Orb';

type Msg = { from: 'aku' | 'kawan'; text: string };

const AWAL: Msg[] = [
  { from: 'aku', text: 'Kenapa besok disuruh pulang jam 4?' },
  {
    from: 'kawan',
    text: 'Tiga hari terakhir kamu narik lebih dari 10 jam, tidurnya di bawah 6 jam. Biasanya habis pola begitu pikiranmu jadi berat. Jadi besok kupulangkan lebih awal.',
  },
  { from: 'aku', text: 'Tadi istirahat jam 12 sampai jam 1' },
];

// Jawaban contoh untuk tampilan; nanti diganti jawaban dari catatan pengguna lewat API.
const JAWABAN: Record<string, string> = {
  'Minggu ini narik berapa jam?': 'Minggu ini 54 jam 30 menit. Tiga hari lewat 8 jam, dan belum ada hari libur.',
  'Hari ini libur': 'Oke, hari ini kucatat libur. Aku nggak kirim pengingat narik hari ini.',
};

export default function KawanPage() {
  const [msgs, setMsgs] = useState<Msg[]>(AWAL);
  const [konfirmasi, setKonfirmasi] = useState<'tanya' | 'simpan' | 'batal'>('tanya');
  const [ketik, setKetik] = useState(false);
  const [teks, setTeks] = useState('');
  const [krisis, setKrisis] = useState(false);
  const bawah = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bawah.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [msgs, ketik, konfirmasi, krisis]);

  function kirim(t: string) {
    const isi = t.trim();
    if (!isi) return;
    setMsgs((m) => [...m, { from: 'aku', text: isi }]);
    setTeks('');
    // Protokol krisis: dicek sebelum apa pun dikirim ke AI.
    if (detectCrisisText(isi).triggered) {
      setKrisis(true);
      return;
    }
    setKetik(true);
    setTimeout(() => {
      setKetik(false);
      setMsgs((m) => [...m, { from: 'kawan', text: JAWABAN[isi] ?? 'Aku catat dulu ya. Jawaban lengkapnya nanti diambil dari catatanmu.' }]);
    }, 1100);
  }

  return (
    <div className="flex flex-1 flex-col lg:mx-auto lg:w-full lg:max-w-[860px] lg:rounded-[32px] lg:border lg:border-white/80 lg:bg-white/35 lg:shadow-[0_20px_50px_-30px_rgba(18,59,46,.35)]">
      <header className="sticky top-0 z-20 flex items-center gap-2.5 border-b border-hair bg-white/70 px-4 pb-3 pt-12 backdrop-blur-xl lg:rounded-t-[32px] lg:px-6 lg:pt-4">
        <Link href="/beranda" aria-label="Kembali" className="grid h-11 w-11 place-items-center lg:hidden">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
        </Link>
        <Orb size={36} tone="lime" face="happy" />
        <div className="flex flex-col">
          <span className="text-[17px] font-bold">Kawan Waras</span>
          <span className="text-[13px] font-semibold text-sub">Jawab dari catatanmu sendiri</span>
        </div>
      </header>

      <div className="flex flex-1 flex-col gap-2.5 px-4 py-[18px] lg:px-6" aria-live="polite">
        {msgs.slice(0, AWAL.length).map((m, i) =>
          m.from === 'aku' ? (
            <div key={i} className="nw-anim-in max-w-[78%] self-end rounded-[20px_20px_6px_20px] bg-brand px-4 py-2.5 text-[16px] leading-snug text-white">{m.text}</div>
          ) : (
            <div key={i} className="nw-anim-in max-w-[84%] self-start nw-glass rounded-[20px_20px_20px_6px] px-4 py-2.5 text-[16px] leading-[1.45]">{m.text}</div>
          )
        )}

        <div className="nw-anim-in mt-1 self-stretch nw-glass rounded-[22px] p-[18px]">
            {konfirmasi === 'tanya' && (
              <div className="flex flex-col gap-3">
                <p className="text-[15px] font-semibold">Simpan ini?</p>
                <div className="flex items-baseline justify-between">
                  <span className="text-[15px] font-semibold text-sub">Istirahat</span>
                  <span className="text-xl font-bold tabular-nums">12.00 sampai 13.00</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button type="button" onClick={() => setKonfirmasi('simpan')} className="nw-btn nw-btn-primary h-11 text-[15px]">Simpan</button>
                  <button type="button" onClick={() => setTeks('Tadi istirahat jam ')} className="nw-btn h-11 bg-fill text-[15px] text-ink">Ubah</button>
                  <button type="button" onClick={() => setKonfirmasi('batal')} className="nw-btn h-11 bg-fill text-[15px] text-ink">Batal</button>
                </div>
              </div>
            )}

            {konfirmasi === 'simpan' && (
              <div className="nw-anim-in flex items-center gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-ok text-white">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
                </span>
                <div className="flex flex-col">
                  <span className="text-[17px] font-bold">Tersimpan</span>
                  <span className="text-sm text-sub">Istirahat 12.00 sampai 13.00</span>
                </div>
              </div>
            )}
            {konfirmasi === 'batal' && <p className="nw-anim-in text-[15px] font-semibold text-sub">Nggak disimpan.</p>}
        </div>

        {msgs.slice(AWAL.length).map((m, i) =>
          m.from === 'aku' ? (
            <div key={i} className="nw-anim-in max-w-[78%] self-end rounded-[20px_20px_6px_20px] bg-brand px-4 py-2.5 text-[16px] leading-snug text-white">{m.text}</div>
          ) : (
            <div key={i} className="nw-anim-in max-w-[84%] self-start nw-glass rounded-[20px_20px_20px_6px] px-4 py-2.5 text-[16px] leading-[1.45]">{m.text}</div>
          )
        )}

        {krisis && (
          <div role="alert" className="nw-anim-in flex flex-col gap-3 self-stretch nw-glass rounded-[22px] border-stop/30 p-[18px]">
            <p className="text-[17px] font-bold leading-snug">Kamu nggak sendirian. Ngobrol sama orang yang bisa bantu sekarang, ya.</p>
            <a href="tel:119" className="nw-btn nw-btn-primary h-12 justify-between gap-3 px-5 text-[16px]">
              Healing119
              <span className="text-[14px] font-normal text-white/60">Telepon 119, lalu tekan 8</span>
            </a>
            <p className="text-sm leading-snug text-sub">Bisa juga hubungi teman, paguyuban, atau puskesmas terdekat.</p>
          </div>
        )}

        {ketik && (
          <div className="flex gap-[5px] self-start nw-glass rounded-[20px_20px_20px_6px] px-4 py-[14px]" aria-label="Kawan Waras sedang mengetik">
            {[0, 0.15, 0.3].map((d) => (
              <span key={d} className="h-[7px] w-[7px] rounded-full bg-sub" style={{ animation: `nw-dot 1s ${d}s infinite` }} />
            ))}
          </div>
        )}
        <div ref={bawah} />
      </div>

      <div className="sticky bottom-[86px] z-20 flex flex-col gap-2.5 border-t border-hair bg-white/75 px-4 pb-3 pt-2.5 backdrop-blur-2xl lg:bottom-0 lg:rounded-b-[32px] lg:px-6 lg:pb-5">
        <div className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
          {Object.keys(JAWABAN).map((q) => (
            <button key={q} type="button" onClick={() => kirim(q)} className="nw-press h-9 shrink-0 rounded-full bg-mint px-4 text-[14px] font-semibold text-brand">
              {q}
            </button>
          ))}
        </div>
        <form
          className="flex items-center gap-2.5"
          onSubmit={(e) => {
            e.preventDefault();
            kirim(teks);
          }}
        >
          <label htmlFor="pesan" className="sr-only">Tulis pesan</label>
          <input
            id="pesan"
            value={teks}
            onChange={(e) => setTeks(e.target.value)}
            placeholder="Tanya atau ceritakan..."
            className="h-11 flex-1 rounded-full bg-fill px-4 text-[16px] outline-none placeholder:text-faint focus-visible:ring-2 focus-visible:ring-accent"
          />
          <button type="submit" aria-label="Kirim" className="nw-press grid h-11 w-11 place-items-center rounded-full bg-brand text-lime">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
          </button>
        </form>
      </div>
    </div>
  );
}

