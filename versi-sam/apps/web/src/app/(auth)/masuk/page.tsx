import Link from 'next/link';
import { isLocalDevDbActive } from '@/lib/local-dev/store';
import { LoginPanel } from '@/components/LoginPanel';
import { Orb } from '@/components/nw/Orb';
import { Logo } from '@/components/nw/Brand';

interface MasukPageProps {
  searchParams: Promise<{ error?: string; next?: string }>;
}

export default async function MasukPage({ searchParams }: MasukPageProps) {
  const params = await searchParams;
  const localMode = isLocalDevDbActive();

  return (
    <div className="nw-ambient min-h-dvh font-nw text-ink antialiased lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      {/* Panel merek: hanya di layar lebar */}
      <aside aria-hidden="true" className="nw-brand-panel relative hidden overflow-hidden text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <Logo light size={34} />
        <div className="relative flex flex-col items-start gap-8">
          <div className="max-w-[340px] rounded-[22px] rounded-bl-[6px] bg-white px-5 py-4 text-[18px] font-semibold leading-snug text-brand shadow-[0_18px_40px_-18px_rgba(0,0,0,.5)]">
            Halo! Aku Kawan Waras. Aku bantu kamu tahu kapan harus berhenti.
          </div>
          <Orb size={200} tone="lime" face="joy" shadow style={{ animation: 'nw-float 3.5s ease-in-out infinite alternate' }} />
        </div>
        <div>
          <p className="text-[40px] font-extrabold leading-[1.05] tracking-[-0.04em]">Tahu kapan berhenti.</p>
        </div>
      </aside>

      <div className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col px-5 pb-10 pt-6 lg:justify-center lg:py-12">
        <Link href="/" className="flex items-center gap-1 self-start py-2 text-[17px] font-semibold text-accent">
          <svg width="10" height="17" viewBox="0 0 10 17" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8.5 1.5l-7 7 7 7" /></svg>
          Kembali
        </Link>

        <div className="mt-8 flex flex-col items-center text-center lg:mt-6 lg:items-start lg:text-left">
          <span className="lg:hidden">
            <Orb size={84} tone="lime" face="happy" shadow />
          </span>
          <h1 className="mt-6 text-[30px] font-extrabold leading-[1.1] tracking-[-0.035em] lg:mt-0 lg:text-[36px]">Masuk ke Narik Waras</h1>
          <p className="mt-2 max-w-[320px] text-[15px] leading-[1.5] text-sub">Simpan jadwal dan pantau kondisi lelahmu dengan aman.</p>
        </div>

        <div className="mt-6">
          <LoginPanel initialError={params.error} nextPath={params.next} demoOnly={localMode} />
        </div>
      </div>
    </div>
  );
}
