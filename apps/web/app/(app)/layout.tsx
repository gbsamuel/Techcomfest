import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { MobileShell } from "@/components/nw/MobileShell";
import { TestSessionProvider } from "@/lib/cek-mata/test-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

async function SignedInShell({ children }: { children: ReactNode }) {
  const supabase = await createSupabaseServerClient();
  const claims = (await supabase?.auth.getClaims())?.data?.claims;
  if (!claims?.sub) redirect("/masuk");

  const name = typeof claims.email === "string" ? claims.email : null;
  return (
    <TestSessionProvider key={claims.sub}>
      <MobileShell displayName={name} role="driver">{children}</MobileShell>
    </TestSessionProvider>
  );
}

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<p role="status" className="p-6">Memuat Narik Waras…</p>}>
      <SignedInShell>{children}</SignedInShell>
    </Suspense>
  );
}
