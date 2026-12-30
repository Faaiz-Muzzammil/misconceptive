"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { SettingHint, SuspectId } from "@/lib/case/schema";
import { allow } from "@/lib/play/rate-limit";
import { authClient } from "@/lib/supabase/auth-client";
import { requireTeacher, safeNext, teacherAuthIsLocal } from "@/lib/teacher/auth";
import * as svc from "@/lib/teacher/service";
import type { ActionResult, DraftCase, TeacherErrorCode } from "@/lib/teacher/types";

/**
 * Server actions for the teacher pages. Every action: checks who is signed
 * in, validates its arguments (they come from the browser, so they are
 * untrusted), then calls the service, which checks ownership. Errors come
 * back as codes; the page turns them into words.
 */

/** AI calls per teacher per minute. Generation is the costly one. */
const AI_BUDGET = { generate: 3, audit: 6, regenerate: 8, report: 6 } as const;

async function run<T>(fn: (teacherId: string) => Promise<T>, ai?: keyof typeof AI_BUDGET): Promise<ActionResult<T>> {
  const teacher = await requireTeacher();
  if (ai && !allow(`teacher-ai:${ai}:${teacher.id}`, AI_BUDGET[ai])) return { ok: false, code: "rate_limited" };
  try {
    return { ok: true, data: await fn(teacher.id) };
  } catch (e) {
    if (e instanceof svc.TeacherError) return { ok: false, code: e.code };
    if (e instanceof z.ZodError) return { ok: false, code: "invalid" };
    // redirect() and notFound() throw on purpose; let them through.
    if (e && typeof e === "object" && "digest" in e) throw e;
    console.error("[teacher action]", e);
    return { ok: false, code: "server" as TeacherErrorCode };
  }
}

const Id = z.string().min(1).max(64);

/* Classes and sessions ---------------------------------------------------------- */

export async function createClassAction(input: unknown) {
  return run((tid) => {
    const b = z.object({ name: z.string().max(200), grade: z.union([z.literal(6), z.literal(7), z.literal(8)]) }).parse(input);
    return svc.createClass(tid, b);
  });
}

const Settings = z
  .object({
    timer_minutes: z.number(),
    max_questions: z.number(),
    max_accusations: z.number(),
    hints_on: z.boolean(),
    pre_post_check_on: z.boolean(),
  })
  .partial();

export async function startSessionAction(input: unknown) {
  return run(async (tid) => {
    const b = z.object({ classId: Id, caseId: Id, settings: Settings }).parse(input);
    const s = await svc.startSession(tid, b);
    return { sessionId: s.id };
  });
}

export async function controlSessionAction(sessionId: unknown, action: unknown) {
  return run(async (tid) => {
    const s = await svc.controlSession(tid, Id.parse(sessionId), z.enum(["start", "pause", "resume", "end"]).parse(action));
    return { status: s.status };
  });
}

export async function pushHintAction(sessionId: unknown, text: unknown) {
  return run((tid) => svc.pushHint(tid, Id.parse(sessionId), z.string().max(400).parse(text)));
}

export async function writeReportAction(sessionId: unknown) {
  return run(async (tid) => {
    const s = await svc.writeSessionReport(tid, Id.parse(sessionId));
    return { status: s.status };
  }, "report");
}

const Band = z.union([z.literal(0), z.literal(1), z.literal(2)]);

export async function overrideGradeAction(sessionId: unknown, accusationId: unknown, override: unknown) {
  return run(async (tid) => {
    const o = z
      .object({ scores: z.object({ clue: Band, concept: Band, conclusion: Band }), misconception_caught: z.boolean(), note: z.string().max(400) })
      .nullable()
      .parse(override);
    await svc.overrideGrade(tid, Id.parse(sessionId), Id.parse(accusationId), o);
    return true;
  });
}

/* Case builder ------------------------------------------------------------------ */

export async function generateDraftAction(input: unknown) {
  return run(
    (tid) => {
      const b = z.object({ misconceptionId: Id, grade: z.union([z.literal(6), z.literal(7), z.literal(8)]), setting: SettingHint }).parse(input);
      return svc.generateDraft(tid, b);
    },
    "generate",
  );
}

export async function saveDraftAction(caseId: unknown, content: unknown): Promise<ActionResult<DraftCase>> {
  return run((tid) => svc.saveDraft(tid, Id.parse(caseId), content));
}

export async function auditDraftAction(caseId: unknown) {
  return run((tid) => svc.auditDraft(tid, Id.parse(caseId)), "audit");
}

const Part = z.discriminatedUnion("kind", [z.object({ kind: z.literal("suspect"), id: SuspectId }), z.object({ kind: z.literal("clue"), id: z.string().regex(/^c[1-9]$/) })]);

export async function regeneratePartAction(caseId: unknown, part: unknown, note: unknown) {
  return run((tid) => svc.regeneratePart(tid, Id.parse(caseId), Part.parse(part), z.string().max(300).parse(note ?? "")), "regenerate");
}

export async function publishCaseAction(caseId: unknown) {
  return run((tid) => svc.publishCase(tid, Id.parse(caseId)));
}

/* Sign in and out ----------------------------------------------------------------- */

async function origin(): Promise<string> {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export type SignInState = { status: "idle" | "sent" | "error"; code?: "invalid" | "rate_limited" | "server" };

export async function sendMagicLinkAction(_prev: SignInState, form: FormData): Promise<SignInState> {
  if (teacherAuthIsLocal()) redirect("/teacher");
  const email = z.string().trim().toLowerCase().email().max(200).safeParse(form.get("email"));
  if (!email.success) return { status: "error", code: "invalid" };
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!allow(`magic:${ip}`, 5) || !allow(`magic:${email.data}`, 3, 10 * 60_000)) return { status: "error", code: "rate_limited" };
  const next = safeNext(String(form.get("next") ?? ""));
  const supabase = await authClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: email.data,
    options: { emailRedirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(next)}`, shouldCreateUser: true },
  });
  if (error) {
    console.warn("[auth] magic link failed", error.status);
    return { status: "error", code: "server" };
  }
  return { status: "sent" };
}

export async function googleSignInAction(form: FormData) {
  if (teacherAuthIsLocal()) redirect("/teacher");
  const next = safeNext(String(form.get("next") ?? ""));
  const supabase = await authClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) redirect("/teacher/login?error=google");
  redirect(data.url);
}

export async function signOutAction() {
  // The local teacher has no account, and the sign in page would send them straight back.
  if (teacherAuthIsLocal()) redirect("/");
  const supabase = await authClient();
  await supabase.auth.signOut();
  redirect("/teacher/login");
}
