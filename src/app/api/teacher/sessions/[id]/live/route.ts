import { NextResponse } from "next/server";
import { allow } from "@/lib/play/rate-limit";
import { currentTeacher } from "@/lib/teacher/auth";
import { getLiveSnapshot, TeacherError } from "@/lib/teacher/service";

export const dynamic = "force-dynamic";

/** The live session page polls this every few seconds. Teacher only, own sessions only. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const teacher = await currentTeacher();
  if (!teacher) return NextResponse.json({ ok: false, code: "not_signed_in" }, { status: 401 });
  if (!allow(`teacher-poll:${teacher.id}`, 120)) return NextResponse.json({ ok: false, code: "rate_limited" }, { status: 429 });
  try {
    const snapshot = await getLiveSnapshot(teacher.id, (await ctx.params).id);
    return NextResponse.json({ ok: true, snapshot }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    if (e instanceof TeacherError) return NextResponse.json({ ok: false, code: e.code }, { status: e.code === "not_found" ? 404 : 400 });
    console.error("[teacher live]", e);
    return NextResponse.json({ ok: false, code: "server" }, { status: 500 });
  }
}
