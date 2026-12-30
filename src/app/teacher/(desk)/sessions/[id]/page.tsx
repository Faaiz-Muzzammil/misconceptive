import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { LiveSession } from "@/components/teacher/live-session";
import { requireTeacher } from "@/lib/teacher/auth";
import { getLiveSnapshot, suggestedHints, TeacherError } from "@/lib/teacher/service";

export const dynamic = "force-dynamic";

export default async function SessionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ view?: string }> }) {
  const teacher = await requireTeacher();
  const { id } = await params;
  const sp = await searchParams;
  try {
    const [snapshot, hints] = await Promise.all([getLiveSnapshot(teacher.id, id), suggestedHints(teacher.id, id)]);
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host") ?? "";
    return <LiveSession initial={snapshot} suggested={hints} playUrl={`${host}/play`} projector={sp.view === "projector"} />;
  } catch (e) {
    if (e instanceof TeacherError && e.code === "not_found") notFound();
    throw e;
  }
}
