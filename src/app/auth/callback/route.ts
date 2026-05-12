import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";

/**
 * Supabase OAuth + email-confirmation callback. Exchanges the `code`
 * query param for a session cookie, then forwards to `next` (or the
 * dashboard by default).
 */
export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") ?? "/dashboard";
  const type = url.searchParams.get("type");

  if (code) {
    const supabase = createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      const errorUrl = new URL("/login", url.origin);
      errorUrl.searchParams.set("error", error.message);
      return NextResponse.redirect(errorUrl);
    }
  }

  if (type === "recovery") {
    return NextResponse.redirect(new URL("/forgot-password?recovery=1", url.origin));
  }

  return NextResponse.redirect(new URL(next, url.origin));
}
