import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseConfig } from "@/lib/supabase/config";

export async function proxy(request: NextRequest) {
  const isProtected = request.nextUrl.pathname !== "/masuk" && request.nextUrl.pathname !== "/daftar";
  const supabaseConfig = getSupabaseConfig();

  if (!supabaseConfig) {
    return isProtected
      ? NextResponse.redirect(new URL("/masuk", request.url))
      : NextResponse.next();
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    supabaseConfig.url,
    supabaseConfig.publishableKey,
    {
      cookieOptions: { httpOnly: true },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet, headers) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, options);
          }
          for (const [name, value] of Object.entries(headers)) {
            response.headers.set(name, value);
          }
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();

  if (isProtected && !data?.claims.sub) {
    const login = NextResponse.redirect(new URL("/masuk", request.url));
    for (const cookie of response.cookies.getAll()) {
      login.cookies.set(cookie);
    }
    login.headers.set("Cache-Control", "private, no-store");
    return login;
  }

  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  matcher: ["/masuk", "/daftar", "/beranda", "/cek-waras/:path*", "/tes-reaksi", "/narik", "/profil", "/jadwal", "/kawan", "/lega", "/istirahat", "/pulang", "/komunitas"],
};
