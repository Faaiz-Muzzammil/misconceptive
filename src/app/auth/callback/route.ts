import { NextResponse } from "next/server";
import { authClient } from "@/lib/supabase/auth-client";
import { safeNext, teacherAuthIsLocal } from "@/lib/teacher/auth";

/** Where magic links and Google sign in land. Swaps the one time code for a session cookie. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const next = safeNext(url.searchParams.get("next"));
  if (teacherAuthIsLocal()) return NextResponse.redirect(new URL(next, url.origin));

  const code = url.searchParams.get("code");
  if (code) {
    const supabase = await authClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
  }
  return NextResponse.redirect(new URL("/teacher/login?error=link", url.origin));
}
