import Link from "next/link";
import { useTranslations } from "next-intl";
import type { StudentInsight } from "@/lib/teacher/students";

/** Names shown before the rest fold away. */
const FIRST = 8;
const FOLD = "rounded-[var(--radius-card)] border border-hairline bg-surface px-5";
const SUMMARY = "flex min-h-12 cursor-pointer items-center font-semibold";

/**
 * Students by name. A student's own picks lead, because they are the only
 * individual evidence. What the whole team believes stays in its own fold and
 * is always worded as the team's.
 */
export function StudentList({ students, showClass }: { students: StudentInsight[]; showClass: boolean }) {
  const t = useTranslations("teacher.insights");
  const own = students.filter((s) => s.need === "own");
  const team = students.filter((s) => s.need === "team");
  const rest = students.filter((s) => s.need === "none");
  const anyPicks = students.some((s) => s.picks.total > 0);

  return (
    <div className="flex flex-col gap-3">
      {own.length > 0 ? (
        <div className={`${FOLD} py-1`}>
          <Rows students={own.slice(0, FIRST)} showClass={showClass} />
          {own.length > FIRST && (
            <details className="border-t border-hairline">
              <summary className={SUMMARY}>{t("studentsMore", { n: own.length - FIRST })}</summary>
              <Rows students={own.slice(FIRST)} showClass={showClass} />
            </details>
          )}
        </div>
      ) : (
        <p className={`${FOLD} py-5 text-fg-muted`}>{anyPicks ? t("studentsNone") : t("studentsNoPicks")}</p>
      )}
      {team.length > 0 && (
        <details className={FOLD}>
          <summary className={SUMMARY}>{t("studentsTeam", { n: team.length })}</summary>
          <p className="max-w-3xl pb-2 text-fg-muted">{t("studentsTeamLede")}</p>
          <Rows students={team} showClass={showClass} />
        </details>
      )}
      {rest.length > 0 && (
        <details className={FOLD}>
          <summary className={SUMMARY}>{t("studentsRest", { n: rest.length })}</summary>
          <Rows students={rest} showClass={showClass} />
        </details>
      )}
    </div>
  );
}

function Rows({ students, showClass }: { students: StudentInsight[]; showClass: boolean }) {
  const t = useTranslations("teacher.insights");
  return (
    <ul className="flex flex-col divide-y divide-hairline">
      {students.map((s) => (
        <li key={s.key} className="grid gap-x-8 gap-y-2 py-4 [overflow-wrap:anywhere] md:grid-cols-[1fr_2fr]">
          <div className="min-w-0">
            <h3 className="text-lg font-extrabold">{s.name}</h3>
            <p className="text-sm text-fg-muted">
              {showClass && `${s.className} · `}
              {t("studentTeam", { names: s.teams.join(", ") })}
            </p>
            <p className="mt-1 text-sm font-semibold tabular-nums">{s.picks.total ? t("studentPicks", s.picks) : t("studentNoPicks")}</p>
          </div>
          <div className="flex min-w-0 flex-col items-start gap-2">
            {s.lastWrong && (
              <div>
                <p className="font-semibold">{t("studentPicked", s.lastWrong)}</p>
                <p className="text-fg-muted">{s.lastWrong.reason ? t("studentReason", { reason: s.lastWrong.reason }) : t("studentNoReason")}</p>
              </div>
            )}
            {s.teamIdeas.length > 0 && (
              <div>
                <p className="text-sm font-semibold text-fg-muted">{t("studentIdeas")}</p>
                <ul>
                  {s.teamIdeas.map((idea) => (
                    <li key={idea}>“{idea}”</li>
                  ))}
                </ul>
              </div>
            )}
            <Link href={`/teacher/sessions/${s.latestSessionId}/report`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
              {t("studentReport")}
              <span className="sr-only">&nbsp;{t("studentReportFor", { name: s.name })}</span>
            </Link>
          </div>
        </li>
      ))}
    </ul>
  );
}
