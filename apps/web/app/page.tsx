import Link from 'next/link';
import { Orb } from '@/components/nw/Orb';
import { Logo } from '@/components/nw/Brand';

const ALUR = [
  { tone: 'calm' as const, face: 'neutral' as const, waktu: 'Pagi, 20 detik', judul: 'Cek Waras', isi: 'Tidur cukup? Ngantuk? Perasaan gimana? Empat ketukan, langsung tahu kondisimu.' },
  { tone: 'lime' as const, face: 'happy' as const, waktu: 'Di jalan', judul: 'Aplikasi diam', isi: 'Nggak ada pertanyaan selama narik. Cuma kabar singkat kalau sudah 4 jam atau waktunya pulang.' },
  { tone: 'dusk' as const, face: 'content' as const, waktu: 'Sore', judul: 'Pulang tenang', isi: 'Rekap hari ini, napas sebentar, lalu HP berhenti ganggu sampai jam tidur.' },
];

const ANGKA = [
  { nilai: '51%', ket: 'kerja 9 sampai 12 jam sehari' },
  { nilai: '55,5%', ket: 'narik tujuh hari seminggu' },
  { nilai: '50,3%', ket: 'pernah kecelakaan kerja' },
];

const PRIVASI = [
  'Cek Mata tidak menyimpan gambar wajahmu.',
  'Tanpa tangkapan layar, tanpa data penumpang.',
  'Hapus akun, semua data ikut terhapus.',
];

const NAV = [
  { href: '#cara', label: 'Cara kerja' },
  { href: '#data', label: 'Kenapa penting' },
  { href: '#privasi', label: 'Privasi' },
];

export default function LandingPage() {
  return (
    <div className="nw-ambient min-h-dvh font-nw text-ink antialiased">
      <header className="sticky top-0 z-30 border-b border-hair bg-white/65 backdrop-blur-2xl backdrop-saturate-150">
        <div className="mx-auto flex h-16 max-w-[1180px] items-center justify-between px-5 lg:px-10">
          <Logo size={30} />
          <nav aria-label="Bagian halaman" className="hidden items-center gap-8 text-[15px] font-semibold text-ink-2 md:flex">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} className="hover:text-brand">{n.label}</a>
            ))}
          </nav>
          <Link href="/masuk" className="nw-btn nw-btn-primary h-10 px-5 text-[14px]">
            Masuk
          </Link>
        </div>
      </header>

      {/* Hero: hijau tua, karakter berdiri di atas jalan bermarka */}
      <section className="px-3 pt-3 lg:px-6 lg:pt-6">
        <div className="nw-brand-panel relative mx-auto max-w-[1228px] overflow-hidden rounded-[36px] text-white">
          <div className="grid items-center gap-10 px-6 pb-0 pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:px-14 lg:pt-16">
            <div className="flex flex-col items-start">
              <span className="rounded-full bg-white/10 px-3 py-1 text-[13px] font-semibold text-lime">Untuk pengemudi ojol</span>
              <h1 className="mt-5 text-[46px] font-extrabold leading-[1.02] tracking-[-0.045em] lg:text-[72px]">
                Tahu kapan berhenti.
              </h1>
              <p className="mt-5 max-w-[460px] text-[17px] leading-[1.55] text-white/75 lg:text-[19px]">
                Cek tenaga dan pikiranmu tiap pagi. Narik Waras yang atur kapan narik, kapan istirahat, kapan pulang.
              </p>
              <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
                <Link href="/masuk" className="nw-btn nw-btn-lime h-[54px] px-7 text-[17px]">
                  Coba sekarang
                </Link>
                <a href="#cara" className="nw-btn h-[54px] px-6 text-[16px] text-white hover:bg-white/10">
                  Lihat cara kerjanya
                </a>
              </div>
            </div>

            <div aria-hidden="true" className="relative mx-auto h-[290px] w-full max-w-[540px] lg:h-[420px]">
              <div className="absolute left-0 top-0 max-w-[230px] rounded-[20px] rounded-bl-[6px] bg-white px-4 py-3 text-[15px] font-semibold leading-snug text-brand shadow-[0_18px_40px_-18px_rgba(0,0,0,.5)] lg:top-6 lg:max-w-[260px] lg:text-[17px]">
                Hari ini cukup, Pak. Pulang jam 16.00, ya.
              </div>
              <span className="absolute right-[14%] top-[12%] hidden sm:block">
                <Orb size={52} tone="sun" face="neutral" />
              </span>
              <span className="absolute bottom-3 left-[2%]">
                <Orb size={78} tone="calm" face="calm" shadow />
              </span>
              <span className="absolute bottom-3 left-1/2 -translate-x-1/2">
                <Orb size={176} tone="lime" face="joy" shadow />
              </span>
              <span className="absolute bottom-3 right-[2%]">
                <Orb size={70} tone="stop" face="sleepy" shadow />
              </span>
            </div>
          </div>
          {/* Jalan */}
          <div aria-hidden="true" className="relative h-[46px] bg-[#0C2920] lg:h-[58px]">
            <span className="nw-marka nw-marka-run absolute inset-x-0 top-1/2 h-[5px] -translate-y-1/2" />
          </div>
        </div>
      </section>

      {/* Cara kerja: tiga waktu dalam sehari, berurutan */}
      <section id="cara" className="mx-auto max-w-[1180px] scroll-mt-20 px-5 py-16 lg:px-10 lg:py-24">
        <h2 className="max-w-[640px] text-[32px] font-extrabold leading-[1.08] tracking-[-0.035em] lg:text-[44px]">Satu hari, dari berangkat sampai pulang.</h2>
        <div className="relative mt-10">
          <span aria-hidden="true" className="nw-marka nw-marka-brand absolute left-[16%] right-[16%] top-[42px] hidden opacity-40 lg:block" />
          <ol className="relative grid gap-4 lg:grid-cols-3 lg:gap-6">
            {ALUR.map((a) => (
              <li key={a.judul} className="nw-glass flex gap-4 rounded-[28px] p-6 lg:flex-col lg:items-center lg:gap-5 lg:p-8 lg:text-center">
                <Orb size={60} tone={a.tone} face={a.face} />
                <div>
                  <p className="text-[13px] font-semibold text-accent">{a.waktu}</p>
                  <p className="mt-0.5 text-[21px] font-extrabold tracking-[-0.02em]">{a.judul}</p>
                  <p className="mt-1.5 text-[15px] leading-[1.5] text-sub">{a.isi}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Angka */}
      <section id="data" className="mx-auto max-w-[1180px] scroll-mt-20 px-5 pb-16 lg:px-10 lg:pb-24">
        <div className="nw-glass rounded-[36px] p-6 lg:p-12">
          <h2 className="max-w-[720px] text-[30px] font-extrabold leading-[1.1] tracking-[-0.035em] lg:text-[40px]">Separuh pengemudi narik 9 sampai 12 jam sehari.</h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-3 lg:mt-12">
            {ANGKA.map((a) => (
              <div key={a.nilai} className="flex flex-col gap-2 border-t-[3px] border-brand pt-4">
                <p className="text-[48px] font-extrabold leading-none tracking-[-0.045em] text-brand tabular-nums lg:text-[64px]">{a.nilai}</p>
                <p className="text-[16px] leading-[1.4] text-ink-2">{a.ket}</p>
              </div>
            ))}
          </div>
          <p className="mt-8 text-[13px] text-sub">Sumber: survei IDEAS terhadap 1.018 pengemudi, Desember 2025.</p>
        </div>
      </section>

      {/* Privasi */}
      <section id="privasi" className="mx-auto max-w-[1180px] scroll-mt-20 px-5 pb-16 lg:px-10 lg:pb-24">
        <div className="nw-brand-panel grid gap-8 overflow-hidden rounded-[36px] px-6 py-10 text-white lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-center lg:px-12 lg:py-14">
          <div className="flex items-center gap-5">
            <Orb size={88} tone="lime" face="content" />
            <h2 className="text-[30px] font-extrabold leading-[1.1] tracking-[-0.035em] lg:text-[40px]">Wajahmu nggak pernah keluar dari HP.</h2>
          </div>
          <ul className="flex flex-col">
            {PRIVASI.map((p, i) => (
              <li key={p} className={`flex items-center gap-3 py-4 text-[16px] leading-[1.45] text-white/85 ${i < PRIVASI.length - 1 ? 'border-b border-white/10' : ''}`}>
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-lime text-brand">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
                </span>
                {p}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto flex max-w-[1180px] flex-col items-center px-5 pb-20 text-center lg:px-10">
        <Orb size={72} tone="lime" face="happy" shadow />
        <h2 className="mt-6 text-[34px] font-extrabold leading-[1.06] tracking-[-0.035em] lg:text-[48px]">Badan juga modal kerja.</h2>
        <p className="mt-3 text-[16px] leading-[1.5] text-sub">Buka dari browser, lalu pasang di layar utama HP.</p>
        <Link href="/masuk" className="nw-btn nw-btn-primary mt-7 h-[54px] w-full px-8 text-[17px] sm:w-auto">
          Mulai sekarang
        </Link>
      </section>

      <footer className="border-t border-hair">
        <div className="mx-auto flex max-w-[1180px] flex-col gap-4 px-5 py-8 text-[13px] leading-[1.5] text-sub sm:flex-row sm:items-center sm:justify-between lg:px-10">
          <Logo size={24} />
          <p>Narik Waras bukan alat diagnosis dan bukan pengganti tenaga kesehatan. TECHCOMFEST 2027.</p>
        </div>
      </footer>
    </div>
  );
}
