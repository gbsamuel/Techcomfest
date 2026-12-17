'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Orb } from '@/components/nw/Orb';
import { useShellUser } from '@/components/nw/MobileShell';
import { useLocal } from '@/components/nw/useLocal';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { hasPublicSupabaseEnv } from '@/lib/supabase/env';

const PENGATURAN = ['Aplikasi ojol', 'Batas jam kerja', 'Notifikasi', 'Unduh data', 'Hapus akun'];

export default function ProfilPage() {
  const router = useRouter();
  const { shortName, role } = useShellUser();
  const [berangkat, setBerangkat] = useLocal<string>('jam-berangkat', '06:30');

  async function keluar() {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    if (hasPublicSupabaseEnv()) {
      await createSupabaseBrowserClient().auth.signOut();
    }
    router.push('/masuk');
    router.refresh();
  }

  return (
    <div className="flex flex-1 flex-col gap-5 px-5 pb-6 pt-12 lg:max-w-[760px] lg:px-0 lg:pb-0 lg:pt-0">
      <h1 className="px-1 text-[32px] font-extrabold leading-none tracking-[-0.035em] lg:px-0 lg:text-[40px]">Profil</h1>

      <div className="flex flex-col items-center gap-3 py-4">
        <Orb size={84} tone="lime" face="happy" shadow />
        <p className="text-[24px] font-semibold tracking-[-0.02em]">{shortName}</p>
        <p className="text-[14px] text-sub">{role === 'organizer' ? 'Pengurus komunitas' : 'Pengemudi'}</p>
      </div>

      <label className="nw-glass flex min-h-[64px] items-center justify-between gap-4 rounded-[22px] px-5 py-3">
        <span>
          <span className="block text-[17px]">Jam berangkat biasa</span>
          <span className="block text-[13px] text-sub">Narik malam juga bisa. Dipakai untuk pengingat Cek Waras dan jadwal.</span>
        </span>
        <input
          type="time"
          value={berangkat}
          onChange={(e) => e.target.value && setBerangkat(e.target.value)}
          className="h-11 shrink-0 rounded-xl bg-mint px-3 text-[17px] font-bold text-brand tabular-nums"
        />
      </label>

      <div className="nw-glass overflow-hidden rounded-[22px]">
        {PENGATURAN.map((p, i) => (
          <div key={p} className={`flex min-h-[52px] items-center justify-between px-5 text-[17px] ${i < PENGATURAN.length - 1 ? 'border-b border-hair' : ''} ${p === 'Hapus akun' ? 'text-stop' : ''}`}>
            {p}
            <span className="text-[13px] text-faint">Segera</span>
          </div>
        ))}
      </div>

      {role === 'organizer' && (
        <Link href="/komunitas" className="nw-glass flex min-h-[52px] items-center justify-between rounded-[22px] px-5 text-[17px]">
          Komunitas
          <svg width="8" height="14" viewBox="0 0 8 14" fill="none" stroke="#A1A1A6" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M1 1l6 6-6 6" /></svg>
        </Link>
      )}

      <button type="button" onClick={keluar} className="nw-glass min-h-[52px] rounded-[22px] text-[17px] text-stop">
        Keluar
      </button>
    </div>
  );
}
