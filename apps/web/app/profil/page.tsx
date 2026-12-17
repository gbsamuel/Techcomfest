import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { consentOptions, rideApps } from "@/lib/profile/options";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { deleteOwnAccount, saveConsents, saveDriverSettings } from "./actions";
import { PushRegistration } from "./push-registration";

const panel = "grid gap-4 rounded-3xl border border-emerald-950/10 bg-white p-5 shadow-sm sm:p-7";
const input = "mt-1 block w-full rounded-xl border border-slate-400 px-3 py-2";
const button = "w-fit rounded-xl bg-teal-900 px-5 py-3 font-semibold text-white hover:bg-teal-800";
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
  const userId = (await supabase?.auth.getClaims())?.data?.claims.sub;
  if (!supabase || !userId) redirect("/masuk");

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
      {notice && <p role="status" className={panel}>{notice}</p>}
      {settings.error || quietHours.error ? (
        <p role="alert" className={panel}>Pengaturan narik belum bisa dimuat.</p>
      ) : (
        <form action={saveDriverSettings} className={panel}>
          <h2 className="text-xl font-semibold">Pengaturan narik</h2>
          <fieldset className="flex flex-wrap gap-x-4 gap-y-2">
            <legend className="mb-2 font-medium">Aplikasi ojol yang dipakai</legend>
            {Object.entries(rideApps).map(([id, label]) => (
              <label key={id} className="flex items-center gap-2">
                <input type="checkbox" name="ride_apps" value={id} defaultChecked={settings.data?.ride_apps.includes(id)} />
                {label}
              </label>
            ))}
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <label>Batas narik harian (jam)
              <input className={input} name="daily_limit_hours" type="number" min="0.5" max="24" step="any"
                defaultValue={settings.data?.daily_limit_minutes === null ? "" : (settings.data?.daily_limit_minutes ?? 480) / 60} />
              <span className="text-sm">Kosongkan untuk mematikan batas pribadi.</span>
            </label>
            <label>Jam berangkat biasa (WIB)
              <input className={input} name="departure_time" type="time" defaultValue={settings.data?.departure_time?.slice(0, 5)} />
            </label>
          </div>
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
          <button className={button}>Simpan pengaturan</button>
        </form>
      )}
      {consents.error ? (
        <p role="alert" className={panel}>Pilihan persetujuan belum bisa dimuat.</p>
      ) : (
        <section className={panel}>
        <form action={saveConsents} className="grid gap-4">
          <h2 className="text-xl font-semibold">Persetujuan</h2>
          <p className="text-sm">Kamu bisa mengubah masing-masing pilihan kapan saja. Matikan persetujuan data kesehatan untuk menghentikan penyimpanan catatan baru.</p>
          {Object.entries(consentOptions).map(([id, [label, detail]]) => (
            <label key={id} className="flex items-start gap-3">
              <input className="mt-1" type="checkbox" name={id} value="yes" defaultChecked={granted.has(id)} />
              <span><strong className="block">{label}</strong><span className="text-sm">{detail}</span></span>
            </label>
          ))}
          <button className={button}>Simpan persetujuan</button>
        </form>
        {pushKey && granted.has("notifications") && <PushRegistration applicationServerKey={pushKey} />}
        </section>
      )}
      <section className={panel}>
        <h2 className="text-xl font-semibold">Hapus akun</h2>
        <p className="text-sm">Ini menghapus akun dan catatan yang tersimpan di Narik Waras secara permanen.</p>
        {canDelete ? (
          <form action={deleteOwnAccount} className="grid gap-4">
            <label>Kata sandi akun<input name="password" type="password" autoComplete="current-password" className={input} required /></label>
            <label className="flex items-center gap-3">
              <input type="checkbox" name="confirm" value="yes" required /> Saya ingin menghapus akun dan catatan saya.
            </label>
            <button className="w-fit rounded-xl bg-red-800 px-5 py-3 font-semibold text-white">Hapus akun permanen</button>
          </form>
        ) : <p className="text-sm">Penghapusan akun belum diaktifkan di server.</p>}
      </section>
    </>
  );
}

export default function ProfilePage({ searchParams }: PageProps<"/profil">) {
  return (
    <main className="min-h-screen bg-[#f3f5ed] px-4 py-8 text-[#152f26]">
      <div className="mx-auto grid max-w-3xl gap-5">
        <Link href="/beranda" className="w-fit text-sm font-semibold hover:underline">Kembali ke Beranda</Link>
        <h1 className="text-3xl font-semibold">Profil</h1>
        <Suspense fallback={<p role="status">Memuat profil.</p>}>
          <ProfileContent searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
