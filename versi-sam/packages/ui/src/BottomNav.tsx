import React from 'react';

export type NavItemId = 'beranda' | 'narik' | 'jadwal' | 'lega' | 'profil' | 'komunitas';

export interface NavItem {
  id: NavItemId;
  label: string;
  href: string;
}

export const DRIVER_NAV_ITEMS: NavItem[] = [
  { id: 'beranda', label: 'Beranda', href: '/beranda' },
  { id: 'narik', label: 'Narik', href: '/narik' },
  { id: 'jadwal', label: 'Jadwal', href: '/jadwal' },
  { id: 'lega', label: 'Lega', href: '/lega' },
  { id: 'profil', label: 'Profil', href: '/profil' },
];

export const ORGANIZER_NAV_ITEM: NavItem = {
  id: 'komunitas',
  label: 'Komunitas',
  href: '/komunitas',
};

export interface AppShellLinkProps {
  href: string;
  className?: string;
  'aria-current'?: 'page' | undefined;
  children: React.ReactNode;
}

export function DefaultNavLink({
  href,
  className,
  children,
  ...rest
}: AppShellLinkProps) {
  return (
    <a href={href} className={className} {...rest}>
      {children}
    </a>
  );
}

export function NavIcon({ id, active }: { id: NavItemId; active: boolean }) {
  const strokeWidth = active ? 2.2 : 1.8;

  switch (id) {
    case 'beranda':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} className="h-5 w-5" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6h-5v6H4a1 1 0 0 1-1-1v-9.5Z" />
        </svg>
      );
    case 'narik':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} className="h-5 w-5" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 7v5l3.5 2" />
        </svg>
      );
    case 'jadwal':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} className="h-5 w-5" aria-hidden="true">
          <rect x="3" y="5" width="18" height="16" rx="3" />
          <path strokeLinecap="round" d="M8 3v4M16 3v4M3 10h18" />
        </svg>
      );
    case 'lega':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} className="h-5 w-5" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 20s-7-4.5-7-10a4.2 4.2 0 0 1 7-3.1A4.2 4.2 0 0 1 19 10c0 5.5-7 10-7 10Z" />
        </svg>
      );
    case 'profil':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} className="h-5 w-5" aria-hidden="true">
          <circle cx="12" cy="8" r="4" />
          <path strokeLinecap="round" d="M4.5 20a7.5 7.5 0 0 1 15 0" />
        </svg>
      );
    case 'komunitas':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} className="h-5 w-5" aria-hidden="true">
          <circle cx="9" cy="9" r="3" />
          <circle cx="16.5" cy="10.5" r="2.5" />
          <path strokeLinecap="round" d="M3.5 19.5a5.5 5.5 0 0 1 11 0M14.5 19.5a4.5 4.5 0 0 1 6 0" />
        </svg>
      );
  }
}

export interface BottomNavProps {
  items: NavItem[];
  currentPath: string;
  LinkComponent?: React.ComponentType<AppShellLinkProps>;
  fixed?: boolean;
}

export function BottomNav({
  items,
  currentPath,
  LinkComponent = DefaultNavLink,
  fixed = true,
}: BottomNavProps) {
  return (
    <nav
      aria-label="Navigasi bawah"
      className={[
        'border-t border-[#E2DDD2] bg-[#FAF7F2]/95 backdrop-blur',
        fixed ? 'fixed inset-x-0 bottom-0 z-40 lg:hidden' : 'rounded-2xl border',
      ].join(' ')}
    >
      <div className="mx-auto flex max-w-lg items-stretch justify-around px-1 py-1">
        {items.map((item) => {
          const active =
            currentPath === item.href || currentPath.startsWith(`${item.href}/`);
          return (
            <LinkComponent
              key={item.id}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={[
                'flex min-h-12 min-w-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 text-xs font-medium',
                active ? 'font-bold text-[#123B2E]' : 'text-[#42524B]',
              ].join(' ')}
            >
              <span
                className={[
                  'flex h-7 w-11 items-center justify-center rounded-full',
                  active ? 'bg-[#F5B83D] text-[#123B2E]' : '',
                ].join(' ')}
              >
                <NavIcon id={item.id} active={active} />
              </span>
              <span>{item.label}</span>
            </LinkComponent>
          );
        })}
      </div>
    </nav>
  );
}
