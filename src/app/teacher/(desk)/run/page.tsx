import { getTranslations } from "next-intl/server";
import { RunForm } from "@/components/teacher/run-form";
import { PageHeader } from "@/components/teacher/ui";
import { requireTeacher } from "@/lib/teacher/auth";
import { DEFAULT_SETTINGS, getDashboard, listCases } from "@/lib/teacher/service";

export const dynamic = "force-dynamic";

/** Session machine draft → ready: pick a class, a case and the settings, then open the lobby. */
export default async function RunPage({ searchParams }: { searchParams: Promise<{ class?: string; case?: string }> }) {
  const teacher = await requireTeacher();
  const sp = await searchParams;
  const [dash, cases] = await Promise.all([getDashboard(teacher.id), listCases(teacher.id)]);
  const t = await getTranslations("teacher.run");
  const published = cases.filter((c) => c.status === "published");

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <PageHeader eyebrow={[t("eyebrow")]} title={t("title")} lede={t("lede")} />
      <RunForm
        classes={dash.classes.map((k) => ({ id: k.id, name: k.name, grade: k.grade, activeSessionId: k.activeSessionId }))}
        cases={published.map((c) => ({ id: c.id, number: c.number, title: c.title, grade: c.grade, concept: c.topicConcept, mine: c.mine }))}
        defaults={DEFAULT_SETTINGS}
        initialClassId={sp.class}
        initialCaseId={sp.case}
      />
    </div>
  );
}
