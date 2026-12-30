import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { InsightsView } from "@/components/teacher/insights-view";
import { PageHeader } from "@/components/teacher/ui";
import { buttonVariants } from "@/components/ui/button";
import { requireTeacher } from "@/lib/teacher/auth";
import { cn } from "@/lib/utils";
import { getInsights, TeacherError } from "@/lib/teacher/service";

export const dynamic = "force-dynamic";

/** One class: the same dashboard, plus its join code and its running session. */
export default async function ClassPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ topic?: string; days?: string }> }) {
  const teacher = await requireTeacher();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  let page;
  try {
    page = await getInsights(teacher.id, { classId: id, topicId: sp.topic, days: Number(sp.days) });
  } catch (e) {
    if (e instanceof TeacherError && e.code === "not_found") notFound();
    throw e;
  }
  const klass = page.klass!;
  const t = await getTranslations("teacher.insights");
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow={[t("classEyebrow"), t("grade", { grade: klass.grade }), t("codeLabel", { code: klass.join_code })]}
        title={klass.name}
        lede={t("classLede")}
        actions={
          <>
            <Link href="/teacher/insights" className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "print:hidden")}>
              {t("allClasses")}
            </Link>
            <Link href={klass.activeSessionId ? `/teacher/sessions/${klass.activeSessionId}` : `/teacher/run?class=${klass.id}`} className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "print:hidden")}>
              {klass.activeSessionId ? t("openLive") : t("run")}
            </Link>
          </>
        }
      />
      <InsightsView page={page} basePath={`/teacher/classes/${klass.id}`} />
    </div>
  );
}
