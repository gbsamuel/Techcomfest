import React from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import {
  LOCAL_SESSION_COOKIE,
  getLocalProfileById,
  isLocalDevDbActive,
} from '@/lib/local-dev/store';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { MobileShell } from '@/components/nw/MobileShell';

export const dynamic = 'force-dynamic';

export default async function AuthenticatedAppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (isLocalDevDbActive()) {
    const cookieStore = await cookies();
    const sessionId = cookieStore.get(LOCAL_SESSION_COOKIE)?.value;
    const localProfile = getLocalProfileById(sessionId);

    if (!localProfile) {
      redirect('/masuk');
    }

    return (
      <MobileShell displayName={localProfile.display_name}>{children}</MobileShell>
    );
  }

  let user = null;
  let profile: {
    display_name: string | null;
  } | null = null;

  try {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.auth.getUser();
    user = data.user;

    if (user) {
      const { data: profileRow } = await supabase
        .from('profiles')
        .select('display_name')
        .eq('id', user.id)
        .maybeSingle();

      if (profileRow) {
        profile = {
          display_name: profileRow.display_name,
        };
      }
    }
  } catch {
    redirect('/masuk?error=env_missing');
  }

  if (!user) {
    redirect('/masuk');
  }

  return (
    <MobileShell displayName={profile?.display_name ?? user.email ?? null}>{children}</MobileShell>
  );
}
