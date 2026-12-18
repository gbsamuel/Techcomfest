import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Orb } from "@/components/nw/Orb";
import { signOut } from "@/app/auth/actions";
import { consentOptions, rideApps } from "@/lib/profile/options";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { deleteOwnAccount, saveConsents, saveDriverSettings } from "./actions";
import { PushRegistration } from "./push-registration";

const panel = "nw-glass grid gap-4 rounded-[22px] p-5";
const input = "mt-1.5 block h-11 w-full rounded-xl bg-mint px-3 text-brand";
const button = "nw-btn nw-btn-primary h-11 px-5";
const row = "flex min-h-[52px] cursor-pointer items-center justify-between px-5 text-[17px]";

const notices = {
  pengaturan: "Pengaturan narik tersimpan.",
  persetujuan: "Pilihan persetujuan tersimpan.",
  isian: "Periksa batas jam dan isi kedua waktu jam sepi dengan nilai yang berbeda.",
  gagal: "Perubahan belum tersimpan. Coba lagi.",
  sandi: "Kata sandi tidak cocok. Akun belum dihapus.",
  "konfirmasi-hapus": "Masukkan kata sandi dan centang konfirmasi untuk menghapus akun.",
  "hapus-belum-aktif": "Penghapusan akun belum diaktifkan di server.",
  "hapus-gagal": "Akun belum bisa dihapus. Coba lagi.",
} as const;

async function ProfileContent({ searchParams }: Pick<PageProps<"/profil">, "searchParams">) {
  const supabase = await createSupabaseServerClient();
  const claims = (await supabase?.auth.getClaims())?.data?.claims;
  if (!supabase || !claims?.sub) redirect("/masuk");
  const userId = claims.sub;

  const [params, settings, quietHours, consents] = await Promise.all([
    searchParams,
    supabase.from("driver_settings").select("ride_apps,daily_limit_minutes,departure_time").eq("user_id", userId).maybeSingle(),
    supabase.from("quiet_hours").select("starts_at,ends_at").eq("user_id", userId).maybeSingle(),
    supabase.from("consents").select("purpose,granted").eq("user_id", userId),
  ]);
  const status = params.status;
  const notice = typeof status === "string" && Object.hasOwn(notices, status) ? notices[status as keyof typeof notices] : null;
  const granted = new Set(consents.data?.filter((consent) => consent.granted).map((consent) => consent.purpose));
  const canDelete = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
  const pushKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();

  return (
    <>
      <div className="flex flex-col items-center gap-3 py-4">
        <Orb size={84} tone="lime" face="happy" shadow />
        <p className="text-[24px] font-semibold tracking-[-0.02em]">{typeof claims.email === "string" ? claims.email.split("@")[0] : "Kawan"}</p>
        <p className="text-[14px] text-sub">Pengemudi</p>
      </div>
      {notice && <p role="status" className={panel}>{notice}</p>}
      {settings.error || quietHours.error ? (
        <p role="alert" className={panel}>Pengaturan narik belum bisa dimuat.</p>
      ) : (
        <form action={saveDriverSettings} className="grid gap-4">
          <label className="nw-glass flex min-h-[64px] items-center justify-between gap-4 rounded-[22px] px-5 py-3">
            <span>
              <span className="block text-[17px]">Jam berangkat biasa</span>
              <span className="block text-[13px] text-sub">Narik malam juga bisa. Dipakai untuk pengingat Cek Waras dan jadwal.</span>
            </span>
            <input className="h-11 shrink-0 rounded-xl bg-mint px-3 text-[17px] font-bold text-brand tabular-nums" name="departure_time" type="time" defaultValue={settings.data?.departure_time?.slice(0, 5)} />
          </label>
          <div className="nw-glass overflow-hidden rounded-[22px]">
            <details className="border-b border-hair">
              <summary className={row}>Aplikasi ojol</summary>
            <fieldset className="flex flex-wrap gap-x-4 gap-y-2 px-5 pb-4">
            {Object.entries(rideApps).map(([id, label]) => (
              <label key={id} className="flex items-center gap-2">
                <input className="accent-[#285443]" type="checkbox" name="ride_apps" value={id} defaultChecked={settings.data?.ride_apps.includes(id)} />
                {label}
              </label>
            ))}
          </fieldset>
          </details>
            <details>
              <summary className={row}>Batas jam kerja</summary>
            <div className="grid gap-4 px-5 pb-4">
          <label className="sm:max-w-xs">Batas narik harian (jam)
            <input className={input} name="daily_limit_hours" type="number" min="0.5" max="24" step="any"
              defaultValue={settings.data?.daily_limit_minutes === null ? "" : (settings.data?.daily_limit_minutes ?? 480) / 60} />
            <span className="mt-1 block text-sm text-[#40594d]">Kosongkan untuk mematikan batas pribadi.</span>
          </label>
          <fieldset>
            <legend className="font-medium">Jam yang biasanya sepi (WIB)</legend>
            {quietHours.data && quietHours.data.starts_at === null && (
              <p className="text-sm">Jam sepi saat ini dipilih per jam. Isi rentang untuk menggantinya.</p>
            )}
            <div className="mt-2 grid gap-4 sm:grid-cols-2">
              <label>Mulai<input className={input} name="quiet_start" type="time" defaultValue={quietHours.data?.starts_at?.slice(0, 5)} /></label>
              <label>Selesai<input className={input} name="quiet_end" type="time" defaultValue={quietHours.data?.ends_at?.slice(0, 5)} /></label>
            </div>
          </fieldset>
            </div>
          </details>
          </div>
          <button className={button}>Simpan pengaturan</button>
        </form>
      )}
      {consents.error ? (
        <p role="alert" className={panel}>Pilihan persetujuan belum bisa dimuat.</p>
      ) : (
        <details className="nw-glass overflow-hidden rounded-[22px]">
          <summary className={row}>Notifikasi dan persetujuan</summary>
          <div className="grid gap-4 px-5 pb-5">
            <form action={saveConsents} className="grid gap-4">
              <p className="text-sm text-[#40594d]">Kamu bisa mengubah pilihan kapan saja. Matikan persetujuan data kesehatan untuk menghentikan penyimpanan catatan baru.</p>
              {Object.entries(consentOptions).map(([id, [label, detail]]) => (
                <label key={id} className="flex flex-row-reverse items-start justify-between gap-4 rounded-2xl border border-[#dce7db] px-4 py-3">
                  <input className="mt-1 size-5 shrink-0 accent-[#285443]" type="checkbox" name={id} value="yes" defaultChecked={granted.has(id)} />
                  <span><strong className="block">{label}</strong><span className="block text-sm text-[#40594d]">{detail}</span></span>
                </label>
              ))}
              <button className={button}>Simpan persetujuan</button>
            </form>
            {pushKey && granted.has("notifications") && <PushRegistration applicationServerKey={pushKey} />}
          </div>
        </details>
      )}
      <details className="nw-glass overflow-hidden rounded-[22px]">
        <summary className={row + " text-stop"}>Hapus akun</summary>
        <div className="grid gap-4 px-5 pb-5">
          <p className="text-sm">Ini menghapus akun dan catatan yang tersimpan di Narik Waras secara permanen.</p>
          {canDelete ? (
            <form action={deleteOwnAccount} className="grid gap-4">
              <label>Kata sandi akun<input name="password" type="password" autoComplete="current-password" className={input} required /></label>
              <label className="flex items-center gap-3">
                <input type="checkbox" name="confirm" value="yes" required /> Saya ingin menghapus akun dan catatan saya.
              </label>
              <button className="nw-btn h-11 w-fit bg-stop px-5 font-semibold text-white">Hapus akun permanen</button>
            </form>
          ) : <p className="text-sm">Penghapusan akun belum diaktifkan di server.</p>}
        </div>
      </details>
      <Link href="/komunitas" className={row + " nw-glass rounded-[22px]"}>Komunitas</Link>
      <form action={signOut}>
        <button className="nw-glass min-h-[52px] w-full rounded-[22px] text-[17px] text-stop">Keluar</button>
      </form>
    </>
  );
}

export default function ProfilePage({ searchParams }: PageProps<"/profil">) {
  return (
    <div className="flex flex-1 flex-col gap-5 px-5 pb-6 pt-12 lg:max-w-[760px] lg:px-0 lg:pb-0 lg:pt-0">
        <h1 className="px-1 text-[32px] font-extrabold leading-none tracking-[-0.035em] lg:px-0 lg:text-[40px]">Profil</h1>
        <Suspense fallback={<p role="status">Memuat profil.</p>}>
          <ProfileContent searchParams={searchParams} />
        </Suspense>
    </div>
  );
}
