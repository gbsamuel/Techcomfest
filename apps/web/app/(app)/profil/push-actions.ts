"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function registerPushSubscription(endpoint: string, publicKey: string, authKey: string) {
  if (
    typeof endpoint !== "string" || endpoint.length > 2048 || !endpoint.startsWith("https://") ||
    typeof publicKey !== "string" || !/^[A-Za-z0-9_-]{87}$/.test(publicKey) ||
    typeof authKey !== "string" || !/^[A-Za-z0-9_-]{22}$/.test(authKey)
  ) return false;

  const supabase = await createSupabaseServerClient(true);
  if (!supabase || !(await supabase.auth.getClaims()).data?.claims.sub) return false;
  const { data, error } = await supabase.rpc("register_push_subscription", {
    p_endpoint: endpoint, p_p256dh: publicKey, p_auth_key: authKey,
  });
  return !error && data === true;
}
