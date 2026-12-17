'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import { hasPublicSupabaseEnv } from '@/lib/supabase/env';

interface LoginPanelProps {
  initialError?: string;
  nextPath?: string;
  /** Mode demo (Supabase belum diisi): sembunyikan login Google & email yang belum bisa jalan. */
  demoOnly?: boolean;
}

export function LoginPanel({ initialError, nextPath, demoOnly = false }: LoginPanelProps) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [loadingAction, setLoadingAction] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(
    initialError === 'env_missing'
      ? 'Konfigurasi Supabase belum diisi di environment server.'
      : initialError
        ? 'Gagal masuk. Silakan coba lagi.'
        : null
  );

  async function handleGoogleLogin() {
    setError(null);
    setMessage(null);
    if (!hasPublicSupabaseEnv()) {
      setError('Konfigurasi Supabase publik belum diisi (.env.local).');
      return;
    }

    setLoadingAction('google');
    try {
      const supabase = createSupabaseBrowserClient();
      const callbackUrl = new URL('/auth/callback', window.location.origin);
      if (nextPath) {
        callbackUrl.searchParams.set('next', nextPath);
      }

      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: callbackUrl.toString(),
        },
      });

      if (oauthError) {
        setError('Login Google gagal dimulai. Periksa pengaturan OAuth Supabase.');
        setLoadingAction(null);
      }
    } catch {
      setError('Tidak bisa menghubungi server autentikasi.');
      setLoadingAction(null);
    }
  }

  async function handleMagicLink(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (!email.trim()) {
      setError('Masukkan alamat email terlebih dahulu.');
      return;
    }
    if (!hasPublicSupabaseEnv()) {
      setError('Konfigurasi Supabase publik belum diisi (.env.local).');
      return;
    }

    setLoadingAction('email');
    try {
      const supabase = createSupabaseBrowserClient();
      const callbackUrl = new URL('/auth/callback', window.location.origin);
      if (nextPath) {
        callbackUrl.searchParams.set('next', nextPath);
      }

      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: callbackUrl.toString(),
        },
      });

      if (otpError) {
        setError('Gagal mengirim link masuk ke email.');
      } else {
        setMessage('Link masuk sudah dikirim. Cek kotak masuk atau folder spam emailmu.');
      }
    } catch {
      setError('Terjadi kesalahan saat mengirim link masuk.');
    } finally {
      setLoadingAction(null);
    }
  }

  async function handleDemoLogin(role: 'driver' | 'organizer') {
    setError(null);
    setMessage(null);
    setLoadingAction(`demo-${role}`);

    try {
      const res = await fetch('/api/auth/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });

      const payload = (await res.json()) as {
        redirectTo?: string;
        error?: string;
      };

      if (!res.ok || !payload.redirectTo) {
        setError(payload.error ?? 'Gagal masuk. Coba lagi, ya.');
        setLoadingAction(null);
        return;
      }

      router.push(payload.redirectTo);
      router.refresh();
    } catch {
      setError('Tidak bisa terhubung ke server.');
      setLoadingAction(null);
    }
  }

  const busy = loadingAction !== null;

  return (
    <div className="flex flex-col gap-5">
      {(error || message) && (
        <div
          role={error ? 'alert' : 'status'}
          className={`nw-glass flex items-start justify-between gap-3 rounded-[18px] px-4 py-3 text-[14px] leading-[1.45] ${error ? 'text-stop' : 'text-ink-2'}`}
        >
          <span>{error ?? message}</span>
          <button type="button" aria-label="Tutup pesan" onClick={() => { setError(null); setMessage(null); }} className="shrink-0 text-faint">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>
      )}

      <div className="nw-glass flex flex-col gap-3 rounded-[24px] p-5">
        <p className="text-[17px] font-semibold tracking-[-0.01em]">Coba tanpa daftar</p>
        <p className="-mt-1 text-[14px] leading-[1.45] text-sub">Langsung pakai tanpa bikin akun.</p>
        <button type="button" onClick={() => handleDemoLogin('driver')} disabled={busy} className="nw-btn nw-btn-primary h-[50px] text-[16px] disabled:opacity-40">
          {loadingAction === 'demo-driver' ? 'Masuk...' : 'Masuk sebagai pengemudi'}
        </button>
        <button type="button" onClick={() => handleDemoLogin('organizer')} disabled={busy} className="nw-btn h-[50px] bg-fill text-[16px] text-ink disabled:opacity-40">
          {loadingAction === 'demo-organizer' ? 'Masuk...' : 'Masuk sebagai pengurus'}
        </button>
      </div>

      {!demoOnly && (<>
      <div className="flex items-center gap-3 px-1 text-[13px] text-faint">
        <span className="h-px flex-1 bg-hair" />
        <span>atau pakai akunmu</span>
        <span className="h-px flex-1 bg-hair" />
      </div>

      <button type="button" onClick={handleGoogleLogin} disabled={busy} className="nw-btn nw-glass h-[50px] text-[16px] disabled:opacity-40">
        {loadingAction === 'google' ? 'Mengarahkan ke Google...' : 'Masuk dengan Google'}
      </button>

      <form onSubmit={handleMagicLink} className="flex flex-col gap-3">
        <label htmlFor="email-input" className="sr-only">Email</label>
        <input
          id="email-input"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="nw-glass h-[50px] w-full rounded-[16px] px-4 text-[17px] text-ink outline-none placeholder:text-faint focus-visible:ring-2 focus-visible:ring-accent"
        />
        <button type="submit" disabled={busy} className="nw-btn h-[50px] bg-fill text-[16px] text-ink disabled:opacity-40">
          {loadingAction === 'email' ? 'Mengirim link...' : 'Kirim link masuk ke email'}
        </button>
      </form>
      </>)}
    </div>
  );
}
