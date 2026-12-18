'use client';

import { useEffect, useState } from 'react';
import { Orb } from '@/components/nw/Orb';
import { KawanSays } from '@/components/nw/Brand';
import { saveCopingChoice } from "./actions";

// Catatan: hanya respons "Order sepi" yang diambil dari dokumen; sisanya draf, perlu ditinjau tim.
// Langkah Atasi 2 Menit juga draf (pustaka resminya ditulis tim). Untuk pemicu uang, langkahnya
// fokus ke reaksi & batas diri, bukan saran keuangan (dokumen 7.4).
const NAPAS = 'Jeda Napas 1 menit';
const ISTIRAHAT = 'Istirahat 15 menit dulu';
const CERITA = 'Cerita ke orang terdekat';
const EMOSI = 'Jangan narik sambil emosi';
const PEMICU = [
  { id: "order_sepi", label: 'Order sepi', reply: 'Sepi bukan berarti kamu kurang usaha. Pola order diatur sistem.', steps: [ISTIRAHAT, NAPAS, 'Taruh HP 5 menit'] },
  { id: "akun_anyep", label: 'Akun anyep', reply: 'Akun lagi anyep itu bukan salahmu. Yang bisa kamu jaga hari ini: badan dan emosimu.', steps: [NAPAS, ISTIRAHAT, CERITA] },
  { id: "cemas_nunggu_order", label: 'Cek aplikasi terus', reply: 'Wajar cemas nunggu order. Coba taruh HP lima menit, order nggak akan lari jauh.', steps: ['Taruh HP 5 menit', NAPAS, ISTIRAHAT] },
  { id: "pelanggan_marah", label: 'Pelanggan marah', reply: 'Marahnya pelanggan bukan ukuran dirimu. Tarik napas dulu sebelum jalan lagi.', steps: [NAPAS, EMOSI, CERITA] },
  { id: "macet_hujan", label: 'Macet atau hujan', reply: 'Cuaca dan jalan di luar kendalimu. Berteduh sebentar juga termasuk kerja yang aman.', steps: ['Berteduh dulu', NAPAS, ISTIRAHAT] },
  { id: "target_belum_tercapai", label: 'Target', reply: 'Target bikin tegang. Jangan narik sambil emosi, itu yang paling berisiko.', steps: [NAPAS, EMOSI, ISTIRAHAT] },
  { id: "utang", label: 'Utang', reply: 'Beban ini berat. Cerita ke orang terdekat bisa bikin sedikit lebih ringan.', steps: [CERITA, NAPAS, EMOSI] },
  { id: "keluarga", label: 'Keluarga', reply: 'Urusan rumah ikut kebawa ke jalan. Boleh berhenti sebentar dulu.', steps: [ISTIRAHAT, CERITA, NAPAS] },
  { id: "badan_sakit", label: 'Badan sakit', reply: 'Badan lagi minta diperhatikan. Istirahat dulu itu bukan malas.', steps: [ISTIRAHAT, 'Minum dan makan dulu', CERITA] },
];

const NAPAS_DETIK = 60;

function JedaNapas() {
  const [mulai, setMulai] = useState<number | null>(null);
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (mulai === null) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [mulai]);

  const lewat = mulai !== null ? Math.max(0, (now - mulai) / 1000) : 0;
  const sisa = Math.max(0, Math.ceil(NAPAS_DETIK - lewat));
  const selesai = mulai !== null && sisa === 0;
  // Animasi bulatan 8 detik: 4 detik membesar, 4 detik mengecil.
  const tarik = Math.floor(lewat / 4) % 2 === 0;

  useEffect(() => {
    if (selesai) navigator.vibrate?.(200);
  }, [selesai]);

  return (
    <section aria-label="Jeda Napas" className="relative flex flex-col items-center gap-4 overflow-hidden rounded-[28px] bg-gradient-to-b from-[#CFE3F5] to-[#E8F1FA] p-6 text-center">
      <div className="flex w-full items-baseline justify-between">
        <p className="text-[17px] font-bold tracking-[-0.01em] text-[#1E4568]">Jeda Napas</p>
        <p className="text-[13px] font-semibold tabular-nums text-[#2D5F8A]">{mulai === null ? '1 menit' : selesai ? 'Selesai' : `${sisa} detik`}</p>
      </div>
      <div className="grid h-[180px] w-[180px] place-items-center">
        {mulai !== null && !selesai ? (
          <Orb key={mulai} size={176} tone="calm" face="calm" breathe />
        ) : (
          <Orb size={128} tone="calm" face={selesai ? 'content' : 'calm'} />
        )}
      </div>
      <p className="min-h-[26px] text-[19px] font-bold tracking-[-0.01em] text-[#1E4568]" aria-live="polite">
        {mulai === null ? 'Ikuti bulatannya pelan-pelan.' : selesai ? 'Udah lebih tenang?' : tarik ? 'Tarik napas…' : 'Buang pelan…'}
      </p>
      <button
        type="button"
        onClick={() => {
          setMulai(mulai !== null && !selesai ? null : Date.now());
          setNow(Date.now());
        }}
        className="nw-btn h-12 w-full bg-[#2D5F8A] text-[16px] text-white"
      >
        {mulai === null ? 'Mulai napas' : selesai ? 'Ulangi' : 'Berhenti'}
      </button>
    </section>
  );
}

export default function LegaPage() {
  const [picked, setPicked] = useState(0);
  const [atasi, setAtasi] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [rencana, setRencana] = useState<{ pemicu: string; langkah: string } | null>(null);
  const p = picked >= 0 ? PEMICU[picked] : null;

  return (
    <div className="flex flex-1 flex-col gap-5 px-5 pb-6 pt-12 lg:gap-6 lg:px-0 lg:pb-0 lg:pt-0">
      <div className="flex items-end justify-between px-1 lg:px-0">
        <div>
          <h1 className="text-[32px] font-extrabold leading-none tracking-[-0.035em] lg:text-[40px]">Lega</h1>
          <p className="mt-2 text-[15px] text-sub">Tempat menurunkan beban, pelan-pelan.</p>
        </div>
        <a href="#bantuan" className="nw-btn nw-btn-primary h-10 px-4 text-[14px] lg:hidden">
          Butuh bantuan
        </a>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:gap-6">
        {/* Pemicu + respons + Atasi 2 Menit, dalam panel biru tenang */}
        <section className="relative flex flex-col gap-5 overflow-hidden rounded-[32px] bg-[#1E4568] p-6 text-white lg:p-8">
          <span aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#5FA4D9]/25 blur-2xl" />
          <div className="relative">
            <p className="text-[19px] font-bold tracking-[-0.01em]">Lagi kepikiran apa?</p>
            <p className="mt-1 text-[14px] text-white/65">Pilih satu. Nggak perlu ngetik.</p>
          </div>
          <div className="relative flex flex-wrap gap-2">
            {PEMICU.map((t, i) => {
              const on = picked === i;
              return (
                <button
                  key={t.label}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    setPicked(on ? -1 : i);
                    setAtasi(false);
                  }}
                  className={`nw-press h-11 rounded-full px-4 text-[15px] font-semibold transition-colors duration-200 ${on ? 'bg-white text-[#1E4568]' : 'border border-white/15 bg-white/[.08] text-white/85 hover:bg-white/15'}`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          {p ? (
            <div key={picked} className="nw-anim-in relative flex flex-col gap-4">
              <KawanSays tone="calm" mood="calm" size={56} dark>
                <p className="text-[18px] font-semibold leading-[1.45] tracking-[-0.01em]">{p.reply}</p>
              </KawanSays>

              {!atasi ? (
                <button type="button" onClick={() => setAtasi(true)} className="nw-btn nw-btn-lime ml-[68px] h-11 self-start px-5 text-[15px]">
                  Atasi dalam 2 menit
                </button>
              ) : (
                <div className="nw-anim-in flex flex-col gap-2 rounded-[24px] bg-white/[.08] p-4">
                  <p className="px-1 text-[14px] font-semibold text-white/75">Pilih satu langkah kecil:</p>
                  {p.steps.map((s, i) => {
                    const on = rencana?.pemicu === p.label && rencana.langkah === s;
                    return (
                      <button
                        key={s}
                        type="button"
                        aria-pressed={on}
                        disabled={saving}
                        onClick={async () => {
                          setSaving(true);
                          setNotice("");
                          try {
                            if (await saveCopingChoice(p.id, s.toLowerCase().replaceAll(" ", "_"))) {
                              setRencana({ pemicu: p.label, langkah: s });
                            } else {
                              setNotice("Pilihan belum disimpan. Periksa persetujuan data kesehatan di Profil.");
                            }
                          } catch {
                            setNotice("Pilihan belum disimpan. Coba lagi.");
                          } finally {
                            setSaving(false);
                          }
                        }}
                        className={`nw-press flex min-h-[52px] items-center gap-3 rounded-[18px] px-4 text-left text-[16px] font-semibold transition-colors ${on ? 'bg-lime text-brand' : 'bg-white/[.07] text-white hover:bg-white/15'}`}
                      >
                        <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-[13px] font-extrabold ${on ? 'bg-brand text-lime' : 'bg-white/15'}`}>{i + 1}</span>
                        {s}
                      </button>
                    );
                  })}
                  {rencana?.pemicu === p.label && (
                    <p className="nw-anim-in px-1 pt-1 text-[14px] text-white/75" aria-live="polite">
                      Oke, “{rencana.langkah}”. Pilihanmu sudah tersimpan.
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : (
            <p className="relative text-[15px] text-white/65">Kalau nggak ada yang pas, ngobrol aja sama Kawan Waras.</p>
          )}
        </section>

        <div className="flex flex-col gap-5 lg:gap-6">
          {notice && <p role="status" className="nw-glass rounded-[22px] p-4">{notice}</p>}
      <JedaNapas />

          <section id="bantuan" aria-label="Bantuan" className="nw-brand-panel flex flex-col gap-3 rounded-[28px] p-5 text-white">
            <div className="flex items-center gap-3">
              <Orb size={40} tone="lime" face="calm" />
              <p className="text-[17px] font-bold tracking-[-0.01em]">Butuh teman bicara sekarang?</p>
            </div>
            {/* wa.me tanpa nomor membuka WhatsApp dengan pilihan kontak; pesan sudah terisi, tetap bisa diubah. */}
            <a
              href={`https://wa.me/?text=${encodeURIComponent('Lagi capek dan pengen ngobrol sebentar. Bisa telepon aku?')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="nw-btn nw-btn-lime h-12 justify-between gap-3 px-5 text-[16px]"
            >
              <span className="whitespace-nowrap">Hubungi keluarga</span>
              <span className="whitespace-nowrap text-[14px] font-semibold text-brand/70">WhatsApp</span>
            </a>
            <a href="tel:119" className="nw-btn h-11 justify-between gap-3 border border-white/20 bg-white/10 px-5 text-[15px] text-white">
              <span className="whitespace-nowrap">Healing119</span>
              <span className="text-right text-[13px] font-semibold text-white/65">Telepon 119, lalu tekan 8</span>
            </a>
            <p className="text-[14px] leading-[1.45] text-white/70">Bisa juga hubungi teman, paguyuban, atau puskesmas terdekat.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
