import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { InsightsView } from "@/components/teacher/insights-view";
import { PageHeader } from "@/components/teacher/ui";
import { buttonVariants } from "@/components/ui/button";
import { requireTeacher } from "@/lib/teacher/auth";
import { cn } from "@/lib/utils";
import { getInsights } from "@/lib/teacher/service";

export const dynamic = "force-dynamic";

/** Every class together: which wrong ideas are still there, and what to teach next. */
export default async function InsightsPage({ searchParams }: { searchParams: Promise<{ topic?: string; days?: string }> }) {
  const teacher = await requireTeacher();
  const sp = await searchParams;
  const page = await getInsights(teacher.id, { topicId: sp.topic, days: Number(sp.days) });
  const t = await getTranslations("teacher.insights");
  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow={[t("eyebrow"), t("everyClass")]}
        title={t("title")}
        lede={t("lede")}
        actions={
          <Link href="/teacher/run" className={cn(buttonVariants({ variant: "secondary", size: "lg" }), "print:hidden")}>
            {t("run")}
          </Link>
        }
      />
      <InsightsView page={page} basePath="/teacher/insights" />
    </div>
  );
}
