'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { detectCrisis } from '@narik-waras/models';
import { replyKawan } from "./actions";
import { Orb } from '@/components/nw/Orb';

type Msg = { from: 'aku' | 'kawan'; text: string; href?: string };

const QUESTIONS = ["Minggu ini narik berapa jam?", "Bagaimana tidur minggu ini?", "Apa jadwal besok?"];
export default function KawanPage() {
  const [msgs, setMsgs] = useState<Msg[]>([{ from: "kawan", text: "Halo! Kamu bisa tanya jadwal, perkiraan beban pikiran, atau ringkasan narik dan tidur minggu ini." }]);
  const [ketik, setKetik] = useState(false);
  const [teks, setTeks] = useState('');
  const [krisis, setKrisis] = useState(false);
  const [allowOpenAI, setAllowOpenAI] = useState(false);
  const bawah = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bawah.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [msgs, ketik, krisis]);

  async function kirim(t: string) {
    const isi = t.trim();
    if (!isi || ketik) return;
    setMsgs((m) => [...m, { from: 'aku', text: isi }]);
    setTeks('');
    // Protokol krisis: dicek sebelum apa pun dikirim ke AI.
    if (detectCrisis(isi).crisis) {
      setKrisis(true);
      return;
    }
    setKetik(true);
    try {
      const reply = await replyKawan(isi, allowOpenAI);
      if ("crisis" in reply && reply.crisis) setKrisis(true);
      if ("text" in reply && reply.text) {
        setMsgs((m) => [...m, { from: "kawan", text: reply.text, href: reply.href }]);
      }
    } catch {
      setMsgs((m) => [...m, { from: "kawan", text: "Jawaban belum bisa dimuat. Coba lagi." }]);
    } finally {
      setKetik(false);
    }  }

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
        {msgs.map((m, i) =>
          m.from === 'aku' ? (
            <div key={i} className="nw-anim-in max-w-[78%] self-end rounded-[20px_20px_6px_20px] bg-brand px-4 py-2.5 text-[16px] leading-snug text-white">{m.text}</div>
          ) : (
            <div key={i} className="nw-anim-in max-w-[84%] self-start nw-glass rounded-[20px_20px_20px_6px] px-4 py-2.5 text-[16px] leading-[1.45]">
              <p className="whitespace-pre-line break-words">{m.text}</p>
              {m.href && <Link href={m.href} className="mt-2 inline-block text-sm font-semibold text-brand underline">
                {m.href === "/profil" ? "Buka Profil" : "Buka Jadwal"}
              </Link>}
            </div>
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
        <label className="flex items-center gap-2 text-[13px] text-sub">
          <input type="checkbox" checked={allowOpenAI} onChange={event => setAllowOpenAI(event.target.checked)} className="size-4 accent-[#123B2E]" />
          Izinkan kirim pertanyaan ke OpenAI selama chat ini
        </label>
        <div className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
          {QUESTIONS.map((q) => (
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
            maxLength={600}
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
