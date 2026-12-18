"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function joinCommunity(form: FormData) {
  const client = await createSupabaseServerClient(true);
  const userId = (await client?.auth.getClaims())?.data?.claims.sub;
  if (!client || !userId) redirect("/masuk");
  const code = form.get("code");
  if (typeof code !== "string" || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(code.trim())) {
    redirect("/komunitas?status=kode");
  }
  const { data, error } = await client.rpc("join_community", { p_invite_code: code.trim() });
  redirect(data && !error ? "/komunitas?status=masuk" : "/komunitas?status=gagal");
}
