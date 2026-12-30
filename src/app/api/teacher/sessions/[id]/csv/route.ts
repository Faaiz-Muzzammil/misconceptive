import { NextResponse } from "next/server";
import { currentTeacher } from "@/lib/teacher/auth";
import { getReportCsv, TeacherError } from "@/lib/teacher/service";

export const dynamic = "force-dynamic";

/** Report export: one row per team. A byte order mark helps Excel read the text as UTF 8. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const teacher = await currentTeacher();
  if (!teacher) return NextResponse.json({ ok: false, code: "not_signed_in" }, { status: 401 });
  try {
    const { csv, filename } = await getReportCsv(teacher.id, (await ctx.params).id);
    return new NextResponse("\uFEFF" + csv, {
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="${filename.replace(/[^\w.\-]/g, "_")}"`,
        "cache-control": "no-store",
      },
    });
  } catch (e) {
    if (e instanceof TeacherError) return NextResponse.json({ ok: false, code: e.code }, { status: e.code === "not_found" ? 404 : 400 });
    console.error("[teacher csv]", e);
    return NextResponse.json({ ok: false, code: "server" }, { status: 500 });
  }
}
