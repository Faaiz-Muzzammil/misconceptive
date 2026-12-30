import { getTranslations } from "next-intl/server";
import { NewCaseFlow } from "@/components/teacher/new-case-flow";
import { PageHeader } from "@/components/teacher/ui";
import { getRepository } from "@/lib/db";
import { requireTeacher } from "@/lib/teacher/auth";

export const dynamic = "force-dynamic";

export default async function NewCasePage({ searchParams }: { searchParams: Promise<{ idea?: string }> }) {
  await requireTeacher();
  const { idea } = await searchParams;
  const repo = getRepository();
  const [topics, bank] = await Promise.all([repo.listTopics(), repo.listMisconceptions()]);
  const t = await getTranslations("teacher.builder");
  return (
    <div className="flex max-w-4xl flex-col gap-8">
      <PageHeader eyebrow={[t("eyebrow")]} title={t("newTitle")} lede={t("newLede")} />
      <NewCaseFlow
        initialIdeaId={idea}
        topics={topics.map((tp) => ({ id: tp.id, concept: tp.concept, unit: tp.unit, grade: tp.grade }))}
        bank={bank.map((m) => ({ id: m.id, topicId: m.topic_id, wrong: m.wrong_idea, right: m.correct_idea, why: m.why_students_believe_it }))}
      />
    </div>
  );
}
