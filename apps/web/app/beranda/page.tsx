import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { signOut } from "@/app/auth/actions";
import { readTodayCheckIn } from "@/app/cek-waras/data";
import { dateInJakarta, describeCheckIn } from "@/app/cek-waras/fields";
import { CheckInIndicators } from "@/app/cek-waras/indicators";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import styles from "./dashboard.module.css";
import { WeeklySummary } from "./weekly-summary";

const iconPaths = {
  home: "M3 10l9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z M9 21v-7h6v7",
  sun: "M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4m0-12.8L17 7M7 17l-1.4 1.4 M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
  grid: "M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z",
  road: "M8 3 4 21M16 3l4 18M12 4v3m0 3v4m0 3v3",
  moon: "M20.9 13.35A9 9 0 0 1 10.65 3.1 9 9 0 1 0 20.9 13.35Z",
  calendar: "M7 3v4m10-4v4M4 10h16M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z",
  heart: "M20.8 8.5c0 4-8.8 9.5-8.8 9.5S3.2 12.5 3.2 8.5a4.4 4.4 0 0 1 8.8 0 4.4 4.4 0 0 1 8.8 0Z",
  chat: "M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.7-3A7.5 7.5 0 1 1 20 11.5Z M9 11.5h6",
  bell: "M18 9a6 6 0 0 0-12 0v4l-2 3h16l-2-3zm-8 10a2 2 0 0 0 4 0",
  person: "M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM5 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2",
  group: "M15 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M21 21v-2a4 4 0 0 0-3-3.9 M12 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm4-3a3 3 0 0 1 0 6",
  exit: "M10 17l5-5-5-5m-6 5h11M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  chevron: "m6 9 6 6 6-6",
};

type IconName = keyof typeof iconPaths;

function Icon({ name }: { name: IconName }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none"
      stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={iconPaths[name]} />
    </svg>
  );
}

const features = [
  { name: "Narik", icon: "road", tone: "teal", href: "/narik" },
  { name: "Pulang Tenang", icon: "moon", tone: "indigo", description: "Tutup sesi dengan rekap singkat dan jeda napas setelah narik." },
  { name: "Jadwal Waras", icon: "calendar", tone: "amber", href: "/jadwal" },
  { name: "Lega", icon: "heart", tone: "rose", description: "Temukan latihan singkat dan pilihan bantuan ketika pikiran terasa berat." },
  { name: "Kawan Waras", icon: "chat", tone: "indigo", description: "Tanyakan cara pakai aplikasi atau minta ringkasan aktivitasmu." },
  { name: "Peringatan Waras", icon: "bell", tone: "amber", description: "Terima pengingat singkat untuk beristirahat atau pulang." },
  { name: "Profil", icon: "person", tone: "teal", href: "/profil" },
  { name: "Komunitas", icon: "group", tone: "rose", description: "Lihat ringkasan kelompok yang ditampilkan dalam bentuk gabungan." },
] as const;

const dateLabel = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "full",
  timeZone: "Asia/Jakarta",
});

async function SignedInContent({ searchParams }: Pick<PageProps<"/beranda">, "searchParams">) {
  const supabase = await createSupabaseServerClient();
  const result = await supabase?.auth.getClaims();
  const userId = result?.data?.claims.sub;

  if (!supabase || !userId) {
    redirect("/masuk");
  }

  const now = new Date();
  const today = dateInJakarta(now);
  const [{ error }, checkIn, activeShift] = await Promise.all([
    searchParams,
    readTodayCheckIn(supabase, userId, today),
    supabase.from("shifts").select("id,breaks(ended_at)")
      .eq("user_id", userId).is("ended_at", null).maybeSingle(),
  ]);
  const values = checkIn.data ? describeCheckIn(checkIn.data) : null;
  const paused = activeShift.data?.breaks.some((entry) => !entry.ended_at);
  const action = activeShift.data
    ? { href: "/narik", label: paused ? "Buka sesi yang dijeda" : "Buka sesi narik", title: paused ? "Kamu sedang jeda." : "Sesi narik sedang berjalan.", copy: "Buka sesi saat kamu sudah berhenti." }
    : checkIn.data && !activeShift.error
      ? { href: "/narik", label: "Mulai Narik", title: "Cek Waras sudah diisi.", copy: "Buka timer untuk mulai mencatat sesi narik." }
      : { href: "/cek-waras", label: checkIn.data ? "Lihat Cek Waras" : "Isi Cek Waras", title: "Cek Waras sebelum narik.", copy: "Catat tidur, kantuk, dan suasana hatimu hari ini." };

  const checkInStatus = checkIn.error ? "Status belum bisa dimuat" : checkIn.data ? "Isian tersimpan" : "Belum diisi";

  return (
    <div className={styles.workspace}>
      <aside className={styles.sidebar}>
        <Link className={styles.brand} href="/beranda">
          <span className={styles.brandMark}><Icon name="road" /></span>
          <span>Narik<br className={styles.brandBreak} /> Waras</span>
        </Link>
        <nav className={styles.navigation} aria-label="Navigasi beranda">
          <Link href="/beranda" aria-current="page"><Icon name="home" /><span>Beranda</span></Link>
          <Link href="/cek-waras"><Icon name="sun" /><span>Cek Waras</span></Link>
          <a href="#fitur"><Icon name="grid" /><span>Fitur lain</span></a>
        </nav>
        <form action={signOut} className={styles.signOut}>
          <button type="submit"><Icon name="exit" /><span>Keluar</span></button>
        </form>
      </aside>

      <main className={styles.content} id="beranda">
        <header className={styles.pageHeader}>
          <h1>Beranda</h1>
          <time dateTime={today}><Icon name="calendar" />{dateLabel.format(now)}</time>
        </header>
        {error === "keluar" && <p className={styles.alert} role="alert">Belum bisa keluar. Coba lagi.</p>}

        <div className={styles.columns}>
          <div className={styles.primary}>
            <section className={styles.hero} aria-labelledby="cek-heading">
              <div className={styles.heroArt} aria-hidden="true"><span /></div>
              <div className={styles.heroCopy}>
                <h2 id="cek-heading">{action.title}</h2>
                <p>{action.copy}</p>
                <Link className={styles.cta} href={action.href}>
                  {action.label}<Icon name="arrow" />
                </Link>
              </div>
            </section>

            <section id="fitur" className={styles.features} aria-labelledby="fitur-heading">
              <h2 id="fitur-heading">Fitur lain</h2>
              <div className={styles.featureGrid}>
                {features.map((feature) => "href" in feature ? (
                  <Link className={`${styles.feature} ${styles.featureLink}`} href={feature.href} key={feature.name} prefetch={false}>
                    <span className={styles.featureIcon} data-tone={feature.tone}><Icon name={feature.icon} /></span>
                    <span>{feature.name}</span>
                    <span className={styles.chevron}><Icon name="arrow" /></span>
                  </Link>
                ) : (
                  <details className={styles.feature} key={feature.name}>
                    <summary>
                      <span className={styles.featureIcon} data-tone={feature.tone}><Icon name={feature.icon} /></span>
                      <span>{feature.name}</span>
                      <span className={styles.chevron}><Icon name="chevron" /></span>
                    </summary>
                    <div className={styles.featureCopy}>
                      <p>{feature.description}</p>
                      <small>Direncanakan</small>
                    </div>
                  </details>
                ))}
              </div>
            </section>
          </div>

          <aside className={styles.overview} aria-labelledby="hari-ini-heading">
            <h2 id="hari-ini-heading">Hari ini</h2>
            <div className={styles.today}>
              <span className={styles.featureIcon} data-tone="teal"><Icon name="sun" /></span>
              <div><strong>Cek Waras</strong><p>{checkInStatus}</p></div>
            </div>

            {checkIn.data && values && (
              <div className="mt-4 grid gap-3">
                <CheckInIndicators entry={checkIn.data} />
                <p className="text-sm">{values.sleep} tidur · {values.sleepiness} · {values.mood}</p>
                <Link href="/cek-waras" className="w-fit py-2 text-sm font-semibold underline">Lihat catatan Cek Waras</Link>
              </div>
            )}

            <WeeklySummary supabase={supabase} userId={userId} today={today} />

            <h3>Alur narik</h3>
            <ol className={styles.timeline}>
              <li><strong>Sebelum berangkat</strong><span>Cek kondisi badan dan pikiran.</span></li>
              <li><strong>Saat narik</strong><span>Catat jeda saat berhenti.</span></li>
              <li><strong>Setelah selesai</strong><span>Tutup sesi dan lihat rekap.</span></li>
            </ol>
          </aside>
        </div>
      </main>
    </div>
  );
}

export default function DashboardPage({ searchParams }: PageProps<"/beranda">) {
  return (
    <Suspense fallback={<p className={styles.loading}>Memeriksa sesi…</p>}>
      <SignedInContent searchParams={searchParams} />
    </Suspense>
  );
}
