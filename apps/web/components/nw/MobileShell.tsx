'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Logo } from './Brand';
import { Orb } from './Orb';

const ICON = {
  beranda: <path d="M3.5 10.5 12 4l8.5 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-4v-6h-6v6H5A1.5 1.5 0 0 1 3.5 19z" />,
  jadwal: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>
  ),
  lega: <path d="M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.3a4.2 4.2 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z" />,
  profil: (
    <>
      <circle cx="12" cy="8.5" r="3.8" />
      <path d="M4.5 20.5c1.4-3.8 4.3-5.6 7.5-5.6s6.1 1.8 7.5 5.6" />
    </>
  ),
  kawan: <path d="M4.5 5.5h15v10.5H10l-5.5 4z" />,
};

const TABS = [
  { href: '/beranda', label: 'Beranda', icon: ICON.beranda },
  { href: '/jadwal', label: 'Jadwal', icon: ICON.jadwal },
  { href: '/lega', label: 'Lega', icon: ICON.lega },
  { href: '/profil', label: 'Profil', icon: ICON.profil },
];

const SIDEBAR = [
  { href: '/beranda', label: 'Beranda', icon: ICON.beranda },
  { href: '/jadwal', label: 'Jadwal', icon: ICON.jadwal },
  { href: '/kawan', label: 'Kawan Waras', icon: ICON.kawan },
  { href: '/lega', label: 'Lega', icon: ICON.lega },
  { href: '/profil', label: 'Profil', icon: ICON.profil },
];

/** Layar penuh tanpa menu: dipakai saat narik, istirahat, cek, dan pulang. */
const IMMERSIVE = ['/narik', '/istirahat', '/cek-waras', '/pulang', '/tes-reaksi'];

export interface ShellUser {
  displayName: string | null;
  role: 'driver' | 'organizer';
}

const ShellContext = React.createContext<ShellUser>({ displayName: null, role: 'driver' });

/** Nama panggilan tanpa keterangan dalam kurung, mis. 'Pak Budi (Contoh)' jadi 'Pak Budi'. */
export function useShellUser(): ShellUser & { shortName: string } {
  const u = React.useContext(ShellContext);
  const shortName = (u.displayName ?? '').replace(/\s*\(.*\)\s*$/, '').split('@')[0] || 'Kawan';
  return { ...u, shortName };
}

function Icon({ children, on }: { children: React.ReactNode; on: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill={on ? 'currentColor' : 'none'} fillOpacity={on ? 0.14 : 0} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

function Sparkle() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M10.5 3.5c.5 3.9 2.6 6 6.5 6.5-3.9.5-6 2.6-6.5 6.5-.5-3.9-2.6-6-6.5-6.5 3.9-.5 6-2.6 6.5-6.5z" />
      <path d="M17.5 13.5c.25 1.9 1.1 2.75 3 3-1.9.25-2.75 1.1-3 3-.25-1.9-1.1-2.75-3-3 1.9-.25 2.75-1.1 3-3z" />
    </svg>
  );
}

/** Kerangka aplikasi: tab bar mengambang di HP, sidebar di layar lebar (1024px ke atas). */
export function MobileShell({ children, displayName, role }: { children: React.ReactNode } & ShellUser) {
  const pathname = usePathname() ?? '';
  const immersive = IMMERSIVE.some((p) => pathname.startsWith(p));
  const shortName = (displayName ?? '').replace(/\s*\(.*\)\s*$/, '').split('@')[0] || 'Kawan';

  return (
    <ShellContext.Provider value={{ displayName, role }}>
      <div className="nw-ambient min-h-dvh font-nw text-ink antialiased">
        {immersive ? (
          <main className="flex min-h-dvh flex-col">{children}</main>
        ) : (
          <div className="lg:grid lg:grid-cols-[272px_minmax(0,1fr)]">
            <aside className="nw-brand-panel sticky top-0 hidden h-dvh flex-col gap-8 overflow-hidden px-5 py-7 text-white lg:flex">
              <Link href="/beranda" aria-label="Narik Waras, ke Beranda" className="relative px-2">
                <Logo light />
              </Link>
              <nav aria-label="Menu utama" className="flex flex-col gap-1">
                {SIDEBAR.map((t) => {
                  const on = pathname.startsWith(t.href);
                  return (
                    <Link
                      key={t.href}
                      href={t.href}
                      aria-current={on ? 'page' : undefined}
                      className={`flex h-12 items-center gap-3 rounded-2xl px-3.5 text-[15px] font-semibold transition-colors ${
                        on ? 'bg-lime text-brand shadow-[0_10px_24px_-12px_rgba(207,234,90,.55)]' : 'text-white/75 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <Icon on={on}>{t.icon}</Icon>
                      {t.label}
                      {t.href === '/kawan' && !on && <span className="ml-auto h-2 w-2 rounded-full bg-lime" />}
                    </Link>
                  );
                })}
              </nav>
              <div className="mt-auto flex flex-col gap-4">
                <div className="flex flex-col gap-3 rounded-[24px] border border-white/10 bg-white/[.07] p-4 text-white">
                  <div className="flex items-center gap-3">
                    <Orb size={44} tone="lime" face="happy" />
                    <p className="text-[14px] font-semibold leading-snug">Capek atau kepikiran? Cerita aja.</p>
                  </div>
                  <Link href="/kawan" className="nw-btn nw-btn-lime h-10 text-[14px]">
                    Ngobrol sama Kawan
                  </Link>
                </div>
                <Link href="/profil" className="flex items-center gap-3 rounded-2xl px-2 py-1.5 hover:bg-white/10">
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-lime text-[14px] font-bold text-brand">{shortName.slice(0, 1)}</span>
                  <span className="flex flex-col leading-tight">
                    <span className="text-[14px] font-semibold">{shortName}</span>
                    <span className="text-[12px] text-white/60">{role === 'organizer' ? 'Pengurus komunitas' : 'Pengemudi'}</span>
                  </span>
                </Link>
              </div>
            </aside>

            <div className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col lg:max-w-[1180px] lg:px-10 lg:py-10">
              <main className="flex flex-1 flex-col">{children}</main>

              <nav
                aria-label="Menu utama"
                className="pointer-events-none sticky bottom-0 z-30 px-4 pt-2 lg:hidden"
                style={{ paddingBottom: 'max(14px, env(safe-area-inset-bottom))' }}
              >
                <div className="pointer-events-auto grid h-16 grid-cols-5 items-center rounded-full border border-white/80 bg-white/80 px-2 shadow-[0_12px_30px_-10px_rgba(18,59,46,.28),inset_0_1px_0_rgba(255,255,255,.9)] backdrop-blur-2xl backdrop-saturate-150">
                  {[TABS[0], TABS[1], null, TABS[2], TABS[3]].map((t) => {
                    if (!t) {
                      const on = pathname.startsWith('/kawan');
                      return (
                        <Link key="kawan" href="/kawan" aria-label="Kawan Waras" aria-current={on ? 'page' : undefined} className="nw-press grid place-items-center">
                          <span className="grid h-[52px] w-[52px] place-items-center rounded-full bg-brand text-lime shadow-[0_8px_18px_-6px_rgba(18,59,46,.6)]">
                            <Sparkle />
                          </span>
                        </Link>
                      );
                    }
                    const on = pathname.startsWith(t.href);
                    return (
                      <Link
                        key={t.href}
                        href={t.href}
                        aria-label={t.label}
                        aria-current={on ? 'page' : undefined}
                        className={`relative grid h-full place-items-center transition-colors ${on ? 'text-brand' : 'text-faint'}`}
                      >
                        <Icon on={on}>{t.icon}</Icon>
                        {on && <span className="absolute bottom-2 h-1 w-3 rounded-full bg-lime-2" />}
                      </Link>
                    );
                  })}
                </div>
              </nav>
            </div>
          </div>
        )}
      </div>
    </ShellContext.Provider>
  );
}
