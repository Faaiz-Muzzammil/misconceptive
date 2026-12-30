import { notFound } from "next/navigation";
import { DraftWorkspace } from "@/components/teacher/draft-workspace";
import { requireTeacher } from "@/lib/teacher/auth";
import { getCaseForTeacher, TeacherError } from "@/lib/teacher/service";

export const dynamic = "force-dynamic";

/** One case for the teacher: full content, audit, student preview. Drafts can be edited; published cases are read only. */
export default async function CasePage({ params }: { params: Promise<{ id: string }> }) {
  const teacher = await requireTeacher();
  const { id } = await params;
  try {
    const { draft, mine } = await getCaseForTeacher(teacher.id, id);
    return <DraftWorkspace draft={draft} mine={mine} />;
  } catch (e) {
    if (e instanceof TeacherError && e.code === "not_found") notFound();
    throw e;
  }
}
