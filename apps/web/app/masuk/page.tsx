import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { signIn, signInDemo } from "@/app/auth/actions";
import { accountButton, accountInput, accountPanel } from "@/components/account-ui";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const messages = {
  input: "Isi email dan kata sandi.",
  credentials: "Tidak bisa masuk. Periksa email dan kata sandimu.",
  confirmation: "Tautan konfirmasi belum bisa digunakan. Buka tautannya di browser yang kamu pakai untuk daftar.",
  unavailable: "Layanan masuk sedang bermasalah. Coba lagi sebentar.",
};

async function LoginForm({ searchParams }: Pick<PageProps<"/masuk">, "searchParams">) {
  const supabase = await createSupabaseServerClient();

  if (!supabase) {
    return <p role="status" className={accountPanel}>Login belum tersedia. Hubungkan proyek Supabase dulu.</p>;
  }

  const { data } = await supabase.auth.getClaims();
  if (data?.claims.sub) {
    redirect("/beranda");
  }

  const { error, status } = await searchParams;
  const message = error === "input" || error === "credentials" || error === "unavailable" || error === "confirmation"
    ? messages[error]
    : null;

  return (
    <form action={signIn} className="flex flex-col gap-3">
      {status === "akun-dihapus" && <p role="status" className="rounded-xl bg-[#edf4dd] p-3 text-sm">Akun Narik Waras sudah dihapus.</p>}
      {message && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{message}</p>}
      <label className="grid gap-1.5 text-sm font-semibold">
        Email
        <input name="email" type="email" autoComplete="username" required className={accountInput} />
      </label>
      <label className="grid gap-1.5 text-sm font-semibold">
        Kata sandi
        <input name="password" type="password" autoComplete="current-password" required className={accountInput} />
      </label>
      <button className={accountButton}>Masuk</button>
    </form>
  );
}

import { Orb } from "@/components/nw/Orb";
import { Logo } from "@/components/nw/Brand";

export default function LoginPage({ searchParams }: PageProps<"/masuk">) {
  return (
    <div className="nw-ambient min-h-dvh font-nw text-ink antialiased lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      {/* Panel merek: hanya di layar lebar */}
      <aside aria-hidden="true" className="nw-brand-panel relative hidden overflow-hidden text-white lg:flex lg:flex-col lg:justify-between lg:p-12">
        <Logo light size={34} />
        <div className="relative flex flex-col items-start gap-8">
          <div className="max-w-[340px] rounded-[22px] rounded-bl-[6px] bg-white px-5 py-4 text-[18px] font-semibold leading-snug text-brand shadow-[0_18px_40px_-18px_rgba(0,0,0,.5)]">
            Halo! Aku Kawan Waras. Aku bantu kamu tahu kapan harus berhenti.
          </div>
          <Orb size={200} tone="lime" face="joy" shadow style={{ animation: 'nw-float 3.5s ease-in-out infinite alternate' }} />
        </div>
        <div>
          <p className="text-[40px] font-extrabold leading-[1.05] tracking-[-0.04em]">Tahu kapan berhenti.</p>
        </div>
      </aside>

      <div className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col px-5 pb-10 pt-6 lg:justify-center lg:py-12">
        <Link href="/" className="flex items-center gap-1 self-start py-2 text-[17px] font-semibold text-accent">
          <svg width="10" height="17" viewBox="0 0 10 17" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8.5 1.5l-7 7 7 7" /></svg>
          Kembali
        </Link>

        <div className="mt-8 flex flex-col items-center text-center lg:mt-6 lg:items-start lg:text-left">
          <span className="lg:hidden">
            <Orb size={84} tone="lime" face="happy" shadow />
          </span>
          <h1 className="mt-6 text-[30px] font-extrabold leading-[1.1] tracking-[-0.035em] lg:mt-0 lg:text-[36px]">Masuk ke Narik Waras</h1>
          <p className="mt-2 max-w-[320px] text-[15px] leading-[1.5] text-sub">Simpan jadwal dan pantau kondisi lelahmu dengan aman.</p>
        </div>

        <div className="mt-6">
          <Suspense fallback={<p role="status">Menyiapkan halaman masuk.</p>}>
            <LoginForm searchParams={searchParams} />
          </Suspense>
          <form action={signInDemo} className="mt-3">
            <button className="nw-btn nw-btn-lime h-[50px] w-full text-[16px]">Coba tanpa daftar</button>
          </form>
          <p className="mt-2 text-center text-[13px] leading-snug text-sub lg:text-left">Memakai akun demo bersama. Jangan isi data pribadi.</p>
          <p className="mt-5 text-center text-sm text-sub lg:text-left">
            Belum punya akun? <Link href="/daftar" className="font-bold text-brand underline">Daftar</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
