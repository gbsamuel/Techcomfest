'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { saveCheckIn } from "./actions";
import { Orb, type OrbMood, type OrbTone } from '@/components/nw/Orb';
import type { CheckIn, Trigger } from "./fields";

const SLEEP_HOURS = [4, 5.5, 6.5, 7];
const MOODS = ["tenang", "cukup_tenang", "biasa", "agak_tertekan", "sangat_tertekan"];
const LEGACY_MOODS = ["tenang", "tenang", "biasa", "terbebani", "terbebani"];
const LEGACY_KSS = [1, 1, 1, 2, 2, 3, 4, 4, 5];
const TRIGGERS: [string, Trigger | null][] = [
  ["Order sepi", "order_sepi"], ["Akun anyep", "akun_anyep"], ["Target", "target"],
  ["Utang", "keuangan_keluarga"], ["Keluarga", "keuangan_keluarga"], ["Badan sakit", "badan"], ["Nggak ada", null],
];

const TIDUR = ['Kurang dari 5 jam', '5 sampai 6 jam', '6 sampai 7 jam', '7 jam atau lebih'];

// Karolinska Sleepiness Scale (Åkerstedt & Gillberg), 9 tingkat, dipilih lewat wajah (dokumen 7.1).
// KSS asli hanya memberi label angka ganjil; label angka genap di sini adalah jembatan di antaranya (perlu dicek tim).
const KSS: { label: string; tone: OrbTone; mood: OrbMood }[] = [
  { label: 'Melek banget', tone: 'lime', mood: 'joy' },
  { label: 'Melek sekali', tone: 'lime', mood: 'happy' },
  { label: 'Melek', tone: 'ok', mood: 'happy' },
  { label: 'Cukup melek', tone: 'ok', mood: 'neutral' },
  { label: 'Biasa, nggak melek nggak ngantuk', tone: 'sun', mood: 'neutral' },
  { label: 'Mulai ada tanda ngantuk', tone: 'sun', mood: 'tired' },
  { label: 'Ngantuk, tapi masih bisa melek', tone: 'warn', mood: 'tired' },
  { label: 'Ngantuk, harus berusaha melek', tone: 'dusk', mood: 'sleepy' },
  { label: 'Ngantuk banget, susah melek', tone: 'stop', mood: 'sleepy' },
];

// Skala suasana hati 1 sampai 5 (dokumen bagian Cek Waras).
const SUASANA: { label: string; tone: OrbTone; mood: OrbMood }[] = [
  { label: 'Tenang', tone: 'ok', mood: 'joy' },
  { label: 'Cukup tenang', tone: 'lime', mood: 'happy' },
  { label: 'Biasa', tone: 'sun', mood: 'neutral' },
  { label: 'Agak tertekan', tone: 'dusk', mood: 'worried' },
  { label: 'Sangat tertekan', tone: 'calm', mood: 'sad' },
];
const SLOT = 150; // lebar tiap karakter di pemilih suasana hati
// Dokumen 7.1: "(opsional) kemarin berat/ringan + pemicu". Ditanya sebagai "hari narik terakhir"
// supaya tetap pas untuk yang narik malam.
const BERAT: { label: string; tone: OrbTone; mood: OrbMood }[] = [
  { label: 'Ringan', tone: 'lime', mood: 'happy' },
  { label: 'Berat', tone: 'dusk', mood: 'tired' },
];

/** Pemilih suasana hati: geser kiri/kanan atau ketuk karakter di samping. */
function MoodPicker({ value, onChange }: { value: number; onChange: (i: number) => void }) {
  const startX = React.useRef<number | null>(null);
  const swiped = React.useRef(false);
  const end = (x: number) => {
    if (startX.current === null) return;
    const dx = x - startX.current;
    startX.current = null;
    if (Math.abs(dx) > 35) {
      swiped.current = true;
      go(value + (dx < 0 ? 1 : -1));
    }
  };
  const go = (i: number) => onChange(Math.max(0, Math.min(SUASANA.length - 1, i)));
  return (
    <div className="flex flex-col items-center">
      <div
        className="relative h-[190px] w-[calc(100%+40px)] touch-pan-y overflow-hidden"
        role="radiogroup"
        aria-label="Suasana hati"
        onPointerDown={(e) => { swiped.current = false; startX.current = e.clientX; }}
        onPointerUp={(e) => end(e.clientX)}
        onPointerCancel={() => { startX.current = null; }}
        onTouchStart={(e) => { swiped.current = false; startX.current = e.touches[0].clientX; }}
        onTouchEnd={(e) => end(e.changedTouches[0].clientX)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') go(value + 1);
          if (e.key === 'ArrowLeft') go(value - 1);
        }}
      >
        <div
          className="absolute top-0 flex h-full items-center transition-transform duration-500"
          style={{ left: '50%', transform: `translateX(${-(value * SLOT + SLOT / 2)}px)`, transitionTimingFunction: 'cubic-bezier(.2,.8,.2,1)' }}
        >
          {SUASANA.map((m, i) => {
            const on = i === value;
            return (
              <button
                key={m.label}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={m.label}
                tabIndex={on ? 0 : -1}
                onClick={() => {
                  if (swiped.current) { swiped.current = false; return; }
                  go(i);
                }}
                className="grid shrink-0 place-items-center transition-opacity duration-500"
                style={{ width: SLOT, opacity: on ? 1 : 0.6 }}
              >
                <Orb size={on ? 144 : 84} tone={m.tone} face={m.mood} shadow={on} />
              </button>
            );
          })}
        </div>
      </div>
      <p key={value} className="nw-face-in mt-4 text-[26px] font-semibold tracking-[-0.02em]" aria-live="polite">{SUASANA[value].label}</p>
      <div className="mt-3 flex gap-1.5" aria-hidden="true">
        {SUASANA.map((m, i) => (
          <span key={m.label} className={`h-1.5 rounded-full transition-all duration-300 ${i === value ? 'w-5 bg-brand' : 'w-1.5 bg-black/15'}`} />
        ))}
      </div>
    </div>
  );
}

function Row({ children, onClick, last }: { children: React.ReactNode; onClick: () => void; last?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-[54px] w-full items-center justify-between px-5 text-left text-[17px] transition-colors active:bg-black/[.04] ${last ? '' : 'border-b border-hair'}`}
    >
      {children}
      <svg width="8" height="14" viewBox="0 0 8 14" fill="none" stroke="#A1A1A6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M1 1l6 6-6 6" /></svg>
    </button>
  );
}

export function CheckInWizard({ today, entry, basicSchema, message }: {
  today: string; entry?: CheckIn; basicSchema: boolean; message?: string;
}) {
  const [step, setStep] = useState(0);
  const [kssPick, setKssPick] = useState<number | null>(entry?.scale_version === 2 ? entry.sleepiness - 1 : null);
  const [moodPick, setMoodPick] = useState(Math.max(0, MOODS.indexOf(entry?.mood ?? "biasa")));
  const [mood, setMood] = useState<number | null>(null);
  const [sleep, setSleep] = useState<number | null>(null);
  const [previousDayLoad, setBerat] = useState(entry?.previous_day_load ?? "");
  const [triggerPick, setTriggerPick] = useState<string | null>(null);
  const selectedMood = mood === null ? (entry?.scale_version === (basicSchema ? 1 : 2) ? entry.mood : "biasa")
    : (basicSchema ? LEGACY_MOODS : MOODS)[mood];
  const sleepBand = entry && (entry.sleep_hours < 5 ? 0 : entry.sleep_hours < 6 ? 1 : entry.sleep_hours < 7 ? 2 : 3);
  const sleepHours = sleep === null ? "" : entry && sleepBand === sleep ? entry.sleep_hours : SLEEP_HOURS[sleep];

  const next = () => setStep((s) => s + 1);
  const tip =
    kssPick === null ? '' : kssPick >= 6 ? 'Jangan berkendara dulu. Istirahat atau tidur sebentar.' : kssPick === 5 ? 'Istirahat singkat dulu sebelum jalan.' : '';

  const title = 'px-1 text-[30px] font-bold leading-[1.1] tracking-[-0.025em]';

  return (
    <div className="flex min-h-dvh flex-1 flex-col px-5 pb-8 pt-14 lg:px-[calc(50%-260px)] lg:pt-16">
      <div className="flex items-center justify-between">
        <Link href="/beranda" aria-label="Tutup" className="nw-press nw-glass grid h-10 w-10 place-items-center rounded-full">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </Link>
        <div className="flex gap-1.5" aria-label={`Langkah ${step + 1} dari 5`}>
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className={`h-1 w-7 rounded-full transition-colors duration-300 ${i <= step ? 'bg-brand' : 'bg-black/10'}`} />
          ))}
        </div>
        <button type="button" onClick={() => setStep(step - 1)} disabled={step === 0}
          aria-label="Langkah sebelumnya" className="grid h-10 w-10 place-items-center rounded-full text-brand disabled:invisible">‹</button>
      </div>

      {message && <p role="alert" className="mt-4 text-sm text-stop">{message}</p>}
      {(step === 0 || step === 4) && (
        <div className="mt-8 flex justify-center">
          <Orb
            size={96}
            tone="calm"
            face="neutral"
            shadow
            style={{ animation: 'nw-float 3s ease-in-out infinite alternate' }}
          />
        </div>
      )}

      <p className="mt-8 px-1 text-[13px] font-medium text-sub">Langkah {step + 1} dari 5</p>

      {step === 0 && (
        <div key="s0" className="nw-anim-in mt-1 flex flex-col">
          <h1 className={title}>Tidur terakhirmu berapa jam?</h1>
          <p className="mt-2 px-1 text-[15px] text-sub">Tidur malam atau siang, yang terakhir sebelum narik.</p>
          <div className="nw-glass mt-6 overflow-hidden rounded-[22px]">
            {TIDUR.map((t, i) => (
              <Row key={t} last={i === TIDUR.length - 1} onClick={() => { setSleep(i); next(); }}>{t}</Row>
            ))}
          </div>
        </div>
      )}

      {step === 1 && (
        <div key="s1" className="nw-anim-in mt-1 flex flex-1 flex-col">
          <h1 className={title}>Seberapa ngantuk sekarang?</h1>
          <p className="mt-2 px-1 text-[15px] text-sub">Pilih wajah yang paling mirip kamu sekarang.</p>
          <div className="mt-5 grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Tingkat ngantuk, 1 sampai 9">
            {KSS.map((k, i) => {
              const on = kssPick === i;
              return (
                <button
                  key={i}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  aria-label={`${i + 1}, ${k.label}`}
                  onClick={() => setKssPick(i)}
                  className={`nw-press relative flex flex-col items-center gap-1.5 rounded-[22px] py-3 transition-colors duration-200 ${on ? 'bg-brand shadow-[0_12px_24px_-12px_rgba(18,59,46,.7)]' : 'nw-glass'}`}
                >
                  <Orb size={on ? 60 : 52} tone={k.tone} face={k.mood} />
                  <span className={`text-[15px] font-extrabold tabular-nums ${on ? 'text-lime' : 'text-sub'}`}>{i + 1}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-4 min-h-[56px] rounded-[18px] bg-mint px-4 py-3 text-center" aria-live="polite">
            {kssPick === null ? (
              <p className="text-[15px] text-sub">1 paling melek, 9 paling ngantuk.</p>
            ) : (
              <>
                <p className="text-[17px] font-bold text-brand">{KSS[kssPick].label}</p>
                {tip && <p className="mt-0.5 text-[14px] font-semibold text-ink-2">{tip}</p>}
              </>
            )}
          </div>
          <div className="flex-1" />
          <button
            type="button"
            disabled={kssPick === null}
            onClick={() => { next(); }}
            className="nw-btn nw-btn-primary mt-3 h-[56px] text-[17px] disabled:opacity-30"
          >
            Lanjut
          </button>
        </div>
      )}

      {step === 2 && (
        <div key="s2" className="nw-anim-in mt-1 flex flex-1 flex-col">
          <h1 className={title}>Gimana perasaanmu sekarang?</h1>
          <p className="mt-2 px-1 text-[15px] text-sub">Geser untuk memilih.</p>
          <div className="mt-6">
            <MoodPicker value={moodPick} onChange={setMoodPick} />
          </div>
          <div className="flex-1" />
          <div className="mt-6 grid grid-cols-2 gap-3">
            <button type="button" onClick={() => { setMood(null); next(); }} className="nw-btn nw-glass h-[56px] text-[17px]">
              Lewati
            </button>
            <button type="button" onClick={() => { setMood(moodPick); next(); }} className="nw-btn nw-btn-primary h-[56px] text-[17px]">
              Lanjut
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div key="s3b" className="nw-anim-in mt-1 flex flex-1 flex-col">
          <h1 className={title}>Hari narik terakhir, rasanya gimana?</h1>
          <p className="mt-2 px-1 text-[15px] text-sub">Boleh dilewati.</p>
          <div className="mt-6 grid grid-cols-2 gap-3">
            {BERAT.map((b) => (
              <button
                key={b.label}
                type="button"
                onClick={() => { setBerat(b.tone === "lime" ? "ringan" : "berat"); next(); }}
                className="nw-press nw-glass flex flex-col items-center gap-3 rounded-[24px] py-6"
              >
                <Orb size={72} tone={b.tone} face={b.mood} />
                <span className="text-[18px] font-bold">{b.label}</span>
              </button>
            ))}
          </div>
          <div className="flex-1" />
          <button type="button" onClick={() => { setBerat(""); next(); }} className="nw-btn nw-glass mt-6 h-[56px] text-[17px]">
            Lewati
          </button>
        </div>
      )}

      {step === 4 && (
        <form action={saveCheckIn} className="nw-anim-in mt-1 flex flex-col">
          <h1 className={title}>Lagi kepikiran apa?</h1>
          <input type="hidden" name="checkin_date" value={today} />
          <input type="hidden" name="scale_version" value={basicSchema ? 1 : 2} />
          <input type="hidden" name="sleep_hours" value={sleepHours} />
          <input type="hidden" name="sleepiness" value={kssPick === null ? "" : basicSchema ? LEGACY_KSS[kssPick] : kssPick + 1} />
          <input type="hidden" name="mood" value={selectedMood} />
          {!basicSchema && <>
            <input type="hidden" name="wake_time" value={entry?.wake_time?.slice(0, 5) ?? ""} />
            <input type="hidden" name="previous_day_load" value={previousDayLoad} />
            {(triggerPick === null ? entry?.triggers ?? [] : TRIGGERS.filter(([label, id]) => label === triggerPick && id !== null).map(([, id]) => id)).map((id) => (
              <input key={id} type="hidden" name="triggers" value={id ?? ""} />
            ))}
            <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Pemicu">
              {TRIGGERS.map(([label]) => (
                <button key={label} type="button" aria-pressed={triggerPick === label}
                  className={`nw-press h-11 rounded-full px-[18px] text-[15px] ${triggerPick === label ? "bg-brand text-white" : "nw-glass"}`}
                  onClick={() => setTriggerPick(label)}>{label}</button>
              ))}
            </div>
          </>}
          <label className="mt-6 flex items-start gap-3 px-1 text-sm text-sub">
            <input className="mt-1 accent-brand" type="checkbox" name="health_consent" value="yes" required />
            Izinkan Narik Waras menyimpan isian kesehatan ini.
          </label>
          <button className="nw-btn nw-btn-primary mt-4 h-[56px] text-[17px]">Simpan Cek Waras</button>
        </form>
      )}
    </div>
  );
}