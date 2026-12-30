import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { env } from "@/lib/env";

/**
 * Supabase client for teacher sign in, bound to the request's cookies. It
 * uses the public anon key and only ever touches `auth`: every data read and
 * write goes through the repository (service role) with ownership checks in
 * `src/lib/teacher/service.ts`.
 */
export async function authClient() {
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    throw new Error("Teacher sign in needs NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  }
  const jar = await cookies();
  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll(list) {
        // Server components cannot set cookies; the middleware refreshes them instead.
        try {
          for (const { name, value, options } of list) jar.set(name, value, options);
        } catch {
          /* read only context */
        }
      },
    },
  });
}
