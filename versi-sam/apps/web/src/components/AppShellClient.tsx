'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AppShell, type AppShellLinkProps } from '@narik-waras/ui';
import type { UserRole } from '@narik-waras/models';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { hasPublicSupabaseEnv } from '@/lib/supabase/env';

function NextNavLink({ href, className, children, ...rest }: AppShellLinkProps) {
  return (
    <Link href={href} className={className} {...rest}>
      {children}
    </Link>
  );
}

export interface AppShellClientProps {
  role: UserRole;
  displayName: string | null;
  isDemo: boolean;
  children: React.ReactNode;
}

export function AppShellClient({
  role,
  displayName,
  isDemo,
  children,
}: AppShellClientProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleSignOut() {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    if (hasPublicSupabaseEnv()) {
      const supabase = createSupabaseBrowserClient();
      await supabase.auth.signOut();
    }
    router.push('/masuk');
    router.refresh();
  }

  return (
    <AppShell
      currentPath={pathname}
      role={role}
      displayName={displayName}
      isDemo={isDemo}
      onSignOut={handleSignOut}
      LinkComponent={NextNavLink}
    >
      {children}
    </AppShell>
  );
}
