import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { joinCommunity } from "./actions";

const messages = {
  kode: "Periksa kembali format kode undangan.",
  masuk: "Kamu sudah bergabung.",
  gagal: "Belum bisa bergabung. Periksa kode dan persetujuan Komunitas di Profil.",
};

async function CommunityContent({ searchParams }: Pick<PageProps<"/komunitas">, "searchParams">) {
  const client = await createSupabaseServerClient();
  const userId = (await client?.auth.getClaims())?.data?.claims.sub;
  if (!client || !userId) redirect("/masuk");
  const [{ status }, communities, consent] = await Promise.all([
    searchParams,
    client.from("communities").select("id,name,owner_id,invite_code").order("name"),
    client.from("consents").select("granted").eq("user_id", userId).eq("purpose", "community").maybeSingle(),
  ]);
  const notice = status === "kode" || status === "masuk" || status === "gagal" ? messages[status] : null;
  return (
    <div className="grid gap-4">
      {notice && <p role="status" className="nw-glass rounded-[22px] p-4">{notice}</p>}
      {consent.data?.granted ? (
        <form action={joinCommunity} className="nw-glass grid gap-3 rounded-[22px] p-5">
          <label className="grid gap-2 font-semibold">
            Kode undangan
            <input name="code" required className="h-12 rounded-xl bg-fill px-3" />
          </label>
          <button className="nw-btn nw-btn-primary h-12">Gabung komunitas</button>
        </form>
      ) : (
        <p className="nw-glass rounded-[22px] p-5">Aktifkan persetujuan Komunitas di <Link className="font-bold underline" href="/profil">Profil</Link> untuk bergabung.</p>
      )}
      <section className="nw-glass grid gap-3 rounded-[22px] p-5">
        <h2 className="text-lg font-bold">Komunitasmu</h2>
        {communities.error ? <p role="alert">Daftar komunitas belum bisa dimuat.</p> : communities.data.length ? (
          <ul className="grid divide-y divide-hair">
            {communities.data.map(community => (
              <li key={community.id} className="py-3">
                <p className="font-semibold">{community.name}</p>
                {community.owner_id === userId && <p className="break-all text-sm text-sub">Kode undangan {community.invite_code}</p>}
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-sub">Kamu belum punya komunitas.</p>}
      </section>
    </div>
  );
}

export default function CommunityPage({ searchParams }: PageProps<"/komunitas">) {
  return (
    <div className="grid w-full max-w-xl gap-5 px-5 pb-6 pt-12 lg:px-0 lg:pt-0">
      <header className="px-1 lg:px-0">
        <h1 className="text-[32px] font-extrabold leading-none tracking-[-0.035em] lg:text-[40px]">Komunitas</h1>
      </header>
      <Suspense fallback={<p role="status">Memuat komunitas…</p>}><CommunityContent searchParams={searchParams} /></Suspense>
    </div>
  );
}
