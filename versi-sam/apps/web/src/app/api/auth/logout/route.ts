import { NextResponse } from 'next/server';
import {
  LOCAL_SESSION_COOKIE,
  isLocalDevDbActive,
} from '@/lib/local-dev/store';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function POST() {
  const response = NextResponse.json({ ok: true });

  if (isLocalDevDbActive()) {
    response.cookies.delete(LOCAL_SESSION_COOKIE);
    return response;
  }

  try {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();
  } catch {
    // Abaikan jika sesi sudah tidak aktif
  }

  return response;
}
