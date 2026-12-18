import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { CheckInWizard } from "./wizard";
import { readTodayCheckIn } from "./data";
import { dateInJakarta } from "./fields";

const feedback = new Map([
  ["isian", "Periksa isian dan centang persetujuan untuk menyimpan."],
  ["gagal", "Isian belum tersimpan. Coba lagi."],
  ["persetujuan", "Aktifkan kembali penyimpanan data kesehatan di Profil agar isian bisa disimpan."],
  ["skala-berubah", "Pilihan Cek Waras sudah berubah. Isi kembali formulir ini."],
  ["hari-berganti", "Tanggal sudah berganti. Isi Cek Waras untuk hari ini."],
]);

async function CheckInContent({ searchParams }: Pick<PageProps<"/cek-waras">, "searchParams">) {
  const supabase = await createSupabaseServerClient();
  const userId = (await supabase?.auth.getClaims())?.data?.claims.sub;
  if (!supabase || !userId) redirect("/masuk");

  const today = dateInJakarta(new Date());
  const [{ status, ubah }, { data: entry, error, basicSchema }] = await Promise.all([
    searchParams,
    readTodayCheckIn(supabase, userId, today),
  ]);
  if (status === "tersimpan") redirect("/beranda");
  if (error) return <p role="alert" className="p-6 text-stop">Cek Waras belum bisa dimuat. Coba muat ulang.</p>;

  const message = typeof status === "string" ? feedback.get(status) : undefined;
  return <CheckInWizard key={today} today={today} entry={ubah === "1" ? entry ?? undefined : undefined}
    basicSchema={basicSchema} message={message} />;
}

export default function CheckInPage({ searchParams }: PageProps<"/cek-waras">) {
  return <Suspense fallback={<p role="status" className="p-6">Memuat Cek Waras.</p>}><CheckInContent searchParams={searchParams} /></Suspense>;
}
