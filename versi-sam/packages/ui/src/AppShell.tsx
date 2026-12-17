import React from 'react';
import {
  BottomNav,
  DRIVER_NAV_ITEMS,
  DefaultNavLink,
  NavIcon,
  ORGANIZER_NAV_ITEM,
  type AppShellLinkProps,
} from './BottomNav.js';

export interface AppShellProps {
  currentPath: string;
  role?: 'driver' | 'organizer';
  displayName?: string | null;
  isDemo?: boolean;
  onSignOut?: () => void;
  LinkComponent?: React.ComponentType<AppShellLinkProps>;
  children: React.ReactNode;
}

export function AppShell({
  currentPath,
  role = 'driver',
  displayName,
  isDemo = false,
  onSignOut,
  LinkComponent = DefaultNavLink,
  children,
}: AppShellProps) {
  const navItems =
    role === 'organizer'
      ? [ORGANIZER_NAV_ITEM, DRIVER_NAV_ITEMS[4]]
      : DRIVER_NAV_ITEMS;

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#17231E] lg:flex">
      {/* Sidebar laptop (>=1024px) */}
      <aside className="bg-hero-grain hidden lg:flex lg:w-64 lg:flex-col lg:justify-between lg:border-r lg:border-[#0C2920] lg:p-6 lg:text-[#FAF7F2]">
        <div>
          <div className="mb-8">
            <p className="text-xl font-bold tracking-tight">Narik Waras</p>
            <p className="mt-1 text-xs text-[#D5E2DC]">Know When to Stop.</p>
          </div>

          <nav aria-label="Navigasi utama" className="space-y-1.5">
            {navItems.map((item) => {
              const active =
                currentPath === item.href || currentPath.startsWith(`${item.href}/`);
              return (
                <LinkComponent
                  key={item.id}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={[
                    'flex min-h-12 items-center gap-3 rounded-2xl px-4 py-3 text-base font-medium transition-colors',
                    active
                      ? 'bg-[#F5B83D] font-bold text-[#123B2E]'
                      : 'text-[#FAF7F2] hover:bg-white/10',
                  ].join(' ')}
                >
                  <NavIcon id={item.id} active={active} />
                  <span>{item.label}</span>
                </LinkComponent>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-white/15 pt-4 text-sm">
          <p className="font-semibold text-[#FAF7F2]">
            {displayName || (role === 'organizer' ? 'Pengurus' : 'Pengemudi')}
          </p>
          {isDemo && (
            <span className="mt-1 inline-block rounded-full bg-[#F5B83D] px-2.5 py-0.5 text-xs font-semibold text-[#123B2E]">
              Akun Demo (contoh)
            </span>
          )}
          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              className="mt-4 flex min-h-12 w-full items-center justify-center rounded-full border border-white/30 px-4 py-2 text-sm font-semibold text-[#FAF7F2] transition-colors hover:bg-white/10"
            >
              Keluar
            </button>
          )}
        </div>
      </aside>

      {/* Konten utama */}
      <div className="flex min-h-screen flex-1 flex-col">
        {/* Header ringkas di HP */}
        <header className="bg-hero-grain flex items-center justify-between border-b border-[#0C2920] px-4 py-3 text-[#FAF7F2] lg:hidden">
          <div>
            <p className="text-lg font-bold tracking-tight">Narik Waras</p>
            {isDemo && (
              <p className="text-xs font-medium text-[#F5B83D]">
                Mode Demo (data contoh)
              </p>
            )}
          </div>
          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-12 rounded-full border border-white/30 px-4 text-sm font-semibold text-[#FAF7F2]"
            >
              Keluar
            </button>
          )}
        </header>

        <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-24 pt-6 lg:px-8 lg:pb-10 lg:pt-8">
          {children}
        </main>
      </div>

      {/* Navigasi bawah di HP (<1024px) */}
      <BottomNav items={navItems} currentPath={currentPath} LinkComponent={LinkComponent} />
    </div>
  );
}
