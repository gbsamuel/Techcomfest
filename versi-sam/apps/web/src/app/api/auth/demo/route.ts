import { NextResponse } from 'next/server';
import {
  LOCAL_SESSION_COOKIE,
  getLocalDemoProfile,
  isLocalDevDbActive,
} from '@/lib/local-dev/store';
import { createSupabaseServerClient } from '@/lib/supabase/server';

interface DemoRequestBody {
  role?: 'driver' | 'organizer';
}

export async function POST(request: Request) {
  let body: DemoRequestBody = {};
  try {
    body = (await request.json()) as DemoRequestBody;
  } catch {
    return NextResponse.json(
      { error: 'Permintaan tidak valid.' },
      { status: 400 }
    );
  }

  const targetRole = body.role === 'organizer' ? 'organizer' : 'driver';
  const redirectTo = targetRole === 'organizer' ? '/komunitas' : '/beranda';

  // Jika development lokal tanpa Supabase, pakai database JSON lokal (.local-db/)
  if (isLocalDevDbActive()) {
    const profile = getLocalDemoProfile(targetRole);
    const response = NextResponse.json({ redirectTo, localMode: true });
    response.cookies.set(LOCAL_SESSION_COOKIE, profile.id, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  }

  const email =
    targetRole === 'organizer'
      ? process.env.DEMO_ORGANIZER_EMAIL
      : process.env.DEMO_DRIVER_EMAIL;
  const password =
    targetRole === 'organizer'
      ? process.env.DEMO_ORGANIZER_PASSWORD
      : process.env.DEMO_DRIVER_PASSWORD;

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
