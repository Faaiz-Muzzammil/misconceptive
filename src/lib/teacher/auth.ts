import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getRepository } from "@/lib/db";
import { env } from "@/lib/env";
import { authClient } from "@/lib/supabase/auth-client";
import { LOCAL_TEACHER_ID } from "./local";

/**
 * Who is the teacher on this request. In LOCAL_MODE (in-memory store) every
 * visitor is the local teacher, so the teacher side works with no account. Otherwise the Supabase Auth session decides, and a teachers
 * row is created on first sign in.
 */

export interface SignedInTeacher {
  id: string;
  name: string;
  email: string | null;
}

export const teacherAuthIsLocal = () => env.localMode || !env.hasSupabase;

export const currentTeacher = cache(async (): Promise<SignedInTeacher | null> => {
  const repo = getRepository();
  if (teacherAuthIsLocal()) {
    const t = await repo.getTeacher(LOCAL_TEACHER_ID);
    return { id: LOCAL_TEACHER_ID, name: t?.name ?? "", email: null };
  }

  const supabase = await authClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  const user = data.user;

  let row = await repo.getTeacher(user.id);
  if (!row) {
    const meta = user.user_metadata as { full_name?: unknown; name?: unknown } | undefined;
    const name = typeof meta?.full_name === "string" ? meta.full_name : typeof meta?.name === "string" ? meta.name : "";
    row = await repo.upsertTeacher({ id: user.id, name: name.slice(0, 80), school: null, city: null, language_pref: "en" });
  }
  return { id: user.id, name: row.name, email: user.email ?? null };
});

/** For teacher pages and actions: the signed in teacher, or off to the sign in page. */
export async function requireTeacher(): Promise<SignedInTeacher> {
  const t = await currentTeacher();
  if (!t) redirect("/teacher/login");
  return t;
}

/** Only same site teacher paths are allowed after sign in (no open redirects). */
export function safeNext(next: string | null | undefined): string {
  return next && /^\/teacher(\/[\w\-/?=&.%]*)?$/.test(next) && !next.startsWith("//") ? next : "/teacher";
}
