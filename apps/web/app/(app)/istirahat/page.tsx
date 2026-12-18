import { Suspense } from "react";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { changeShift } from "../narik/actions";
import { RestScreen } from "./rest-screen";

async function CurrentBreak() {
  const client = await createSupabaseServerClient();
  const userId = (await client?.auth.getClaims())?.data?.claims.sub;
  if (!client || !userId) redirect("/masuk");
  const { data: shift, error } = await client.from("shifts")
    .select("id,revision,breaks(started_at,ended_at)")
    .eq("user_id", userId).is("ended_at", null).maybeSingle();
  if (error) return <p role="alert" className="p-6">Waktu istirahat belum bisa dimuat.</p>;
  const current = shift?.breaks.find(entry => !entry.ended_at);
  if (!shift || !current) redirect("/narik");
  const now = new Date();
  return <RestScreen startedAt={Date.parse(current.started_at)} nowAt={now.getTime()} resume={changeShift.bind(null, shift.id, shift.revision)} />;
}

export default function IstirahatPage() {
  return <Suspense fallback={<p role="status" className="p-6">Memuat waktu istirahat…</p>}><CurrentBreak /></Suspense>;
}
