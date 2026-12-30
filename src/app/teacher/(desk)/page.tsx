import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ClassCode } from "@/components/teacher/copy-code";
import { NewClassForm } from "@/components/teacher/new-class-form";
import { Empty, PageHeader, StatusStamp } from "@/components/teacher/ui";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/case-primitives";
import { requireTeacher } from "@/lib/teacher/auth";
import { getDashboard } from "@/lib/teacher/service";
import { caseNumber } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const teacher = await requireTeacher();
  const data = await getDashboard(teacher.id);
  const t = await getTranslations("teacher.dashboard");
  const dates = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  return (
    <div className="flex flex-col gap-14">
      <PageHeader
        title={t("title")}
        actions={
          <Link href="/teacher/run" className={buttonVariants({ variant: "brand", size: "lg" })}>
            {t("run")}
          </Link>
        }
      />

      <section aria-labelledby="classes-title" className="flex flex-col gap-4">
        <h2 id="classes-title" className="sr-only">
          {t("classesTitle")}
        </h2>
        {data.classes.length === 0 ? (
          <Empty>{t("emptyClasses")}</Empty>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.classes.map((k) => {
              const running = data.sessions.find((s) => s.id === k.activeSessionId);
              return (
              <li key={k.id}>
                <Card className="flex h-full flex-col gap-5 rounded-[20px] p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-h3 break-words">{k.name}</h3>
                      <p className="mt-1 text-sm text-fg-muted">
                        {running ? `${running.caseTitle} · ${t("teams", { n: running.teamCount })}` : t("grade", { grade: k.grade })}
                      </p>
                    </div>
                    {k.activeStatus && <StatusStamp status={k.activeStatus} />}
                  </div>
                  <ClassCode code={k.join_code} />
                  <div className="mt-auto flex flex-wrap gap-2">
                    {k.activeSessionId ? (
                      <Link href={`/teacher/sessions/${k.activeSessionId}`} className={buttonVariants({ variant: "secondary", size: "sm" })}>
                        {t("openLive")}
                      </Link>
                    ) : (
                      <Link href={`/teacher/run?class=${k.id}`} className={buttonVariants({ variant: "secondary", size: "sm" })}>
                        {t("runHere")}
                      </Link>
                    )}
                    <Link href={`/teacher/classes/${k.id}`} className={buttonVariants({ variant: "ghost", size: "sm" })}>
                      {t("insights")}
                    </Link>
                  </div>
                </Card>
              </li>
              );
            })}
          </ul>
        )}
        <NewClassForm />
      </section>

      <section aria-labelledby="sessions-title" className="flex flex-col gap-4">
        <h2 id="sessions-title" className="text-h3">
          {t("sessionsTitle")}
        </h2>
        {data.sessions.length === 0 ? (
          <Empty>{t("emptySessions")}</Empty>
        ) : (
          <ul className="divide-y divide-hairline rounded-[20px] border border-hairline bg-surface">
            {data.sessions.map((s) => {
              const done = s.status === "ended" || s.status === "report_ready";
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
                  <div className="min-w-0 flex-1 max-sm:basis-full">
                    <p className="font-semibold">{s.caseTitle}</p>
                    <p className="mt-0.5 text-sm text-fg-muted">{[`No. ${caseNumber(s.caseNumber)}`, s.className, dates.format(new Date(s.createdAt)), t("teams", { n: s.teamCount })].join(" · ")}</p>
                  </div>
                  <StatusStamp status={s.status} />
                  <Link
                    href={done ? `/teacher/sessions/${s.id}/report` : `/teacher/sessions/${s.id}`}
                    className={buttonVariants({ variant: "secondary", size: "sm" })}
                  >
                    {done ? t("openReport") : t("openSession")}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
