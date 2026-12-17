import { NextResponse } from 'next/server';
import { isLocalDevDbActive } from '@/lib/local-dev/store';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function GET() {
  const hasSupabaseEnv = Boolean(
    (process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL) &&
      (process.env.SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  );
  const localMode = isLocalDevDbActive();

  let dbReachable = localMode;
  if (hasSupabaseEnv) {
    try {
      const supabase = await createSupabaseServerClient();
      const { error } = await supabase
        .from('profiles')
        .select('id', { count: 'exact', head: true });
      dbReachable = !error;
    } catch {
      dbReachable = false;
    }
  }

  return NextResponse.json({
    ok: true,
    mode: localMode ? 'local-dev' : 'supabase',
    supabaseConfigured: hasSupabaseEnv,
    dbReachable,
    timestamp: new Date().toISOString(),
  });
}
