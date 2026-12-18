import { NextResponse } from 'next/server';
import {
  LOCAL_SESSION_COOKIE,
  getLocalDemoProfile,
  isLocalDevDbActive,
} from '@/lib/local-dev/store';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function POST() {
  const redirectTo = '/beranda';

  // Jika development lokal tanpa Supabase, pakai database JSON lokal (.local-db/)
  if (isLocalDevDbActive()) {
    const profile = getLocalDemoProfile();
    const response = NextResponse.json({ redirectTo, localMode: true });
    response.cookies.set(LOCAL_SESSION_COOKIE, profile.id, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  }

  const email = process.env.DEMO_DRIVER_EMAIL;
  const password = process.env.DEMO_DRIVER_PASSWORD;

  if (!email || !password) {
    return NextResponse.json(
      {
        error:
          'Akun demo belum dikonfigurasi di environment server (DEMO_*).',
      },
      { status: 503 }
    );
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user) {
      return NextResponse.json(
        {
          error:
            'Gagal masuk ke akun demo. Pastikan akun demo sudah dibuat di Supabase Auth.',
        },
        { status: 401 }
      );
    }

    return NextResponse.json({ redirectTo });
  } catch {
    return NextResponse.json(
      { error: 'Terjadi gangguan koneksi ke server autentikasi.' },
      { status: 500 }
    );
  }
}
