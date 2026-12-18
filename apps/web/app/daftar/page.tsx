import { Orb } from "@/components/nw/Orb";
import { accountInput, accountPanel } from "@/components/account-ui";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { signUp } from "@/app/auth/actions";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const errors = new Map([
  ["isian", "Isi email yang valid dan kata sandi minimal 8 karakter."],
  ["sandi", "Kedua kata sandi belum sama."],
  ["sandi-lemah", "Kata sandi terlalu lemah. Coba kata sandi yang lebih panjang dan unik."],
  ["konfigurasi", "Pendaftaran belum tersedia di alamat aplikasi ini."],
  ["email", "Layanan email proyek ini belum bisa mengirim konfirmasi ke alamatmu."],
  ["batas", "Pengiriman email sedang dibatasi. Coba lagi nanti."],
  ["gagal", "Pendaftaran belum berhasil. Coba lagi."],
]);

const inputClass = accountInput;

async function SignUpForm({ searchParams }: Pick<PageProps<"/daftar">, "searchParams">) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return <p role="status">Pendaftaran belum tersedia. Hubungkan proyek Supabase dulu.</p>;
  }

  const { data } = await supabase.auth.getClaims();
  if (data?.claims.sub) {
    redirect("/beranda");
  }

  const { status } = await searchParams;
  if (status === "konfirmasi") {
    return (
      <p role="status" className="rounded-lg bg-emerald-50 p-4 text-emerald-950">
        Cek email untuk tautan konfirmasi. Buka tautannya di browser yang kamu pakai untuk daftar.
        Kalau sudah punya akun, kamu bisa langsung masuk.
      </p>
    );
  }

  const message = typeof status === "string" ? errors.get(status) : undefined;
  return (
    <form action={signUp} className={accountPanel + " grid gap-4"}>
      {message && <p role="alert" className="text-red-700">{message}</p>}
      <label className="grid gap-1 font-medium">
        Email
        <input name="email" type="email" autoComplete="email" maxLength={254} required className={inputClass} />
      </label>
      <label className="grid gap-1 font-medium">
        Kata sandi
        <input name="password" type="password" autoComplete="new-password" minLength={8}
          aria-describedby="password-hint" required className={inputClass} />
        <span id="password-hint" className="text-sm font-normal text-slate-600">Minimal 8 karakter.</span>
      </label>
      <label className="grid gap-1 font-medium">
        Ulangi kata sandi
        <input name="password_confirmation" type="password" autoComplete="new-password"
          minLength={8} required className={inputClass} />
      </label>
      <button type="submit" className="nw-btn nw-btn-primary min-h-12 px-5">
        Buat akun
      </button>
    </form>
  );
}

export default function SignUpPage({ searchParams }: PageProps<"/daftar">) {
  return (
    <main className="nw-ambient min-h-dvh font-nw text-ink"><div className="mx-auto grid max-w-[440px] justify-items-stretch gap-5 px-5 py-8 lg:py-16">
      <Link href="/" className="w-fit underline">Narik Waras</Link>
      <Orb className="justify-self-center" size={84} tone="lime" face="happy" shadow /><h1 className="text-center text-[30px] font-extrabold tracking-tight">Daftar Narik Waras</h1>
      <Suspense fallback={<p>Menyiapkan formulir daftar…</p>}>
        <SignUpForm searchParams={searchParams} />
      </Suspense>
      <p className="text-sm text-slate-700">Sudah punya akun? <Link href="/masuk" className="font-semibold text-emerald-900 underline">Masuk</Link></p>
    </div></main>
  );
}
