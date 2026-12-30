import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { CheckShift, Heatmap, ScoreDistribution } from "@/components/teacher/report-charts";
import { OverrideForm, ReportToolbar, WriteReportButton } from "@/components/teacher/report-actions";
import { Empty, PageHeader, StatusStamp } from "@/components/teacher/ui";
import { buttonVariants } from "@/components/ui/button";
import { Card, ConceptPill, LetterBadge, MonoLabel, Stamp } from "@/components/ui/case-primitives";
import { requireTeacher } from "@/lib/teacher/auth";
import { getReport, TeacherError } from "@/lib/teacher/service";
import { caseNumber } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** Brief section 9. The misconception, not the score, leads the report. */
export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const teacher = await requireTeacher();
  const { id } = await params;
  let page;
  try {
    page = await getReport(teacher.id, id);
  } catch (e) {
    if (e instanceof TeacherError && e.code === "not_found") notFound();
    throw e;
  }
  const { session, klass, caseRow, data } = page;
  const t = await getTranslations("teacher.report");
  const over = session.status === "ended" || session.status === "report_ready";
  const flagged = data.teams.filter((tm) => tm.flags.wellbeing > 0);
  const suspects = new Map(caseRow.content.suspects.map((s) => [s.id, s.name]));
  const clueText = new Map(caseRow.content.clues.map((c) => [c.id, c.text]));
  const dates = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });

  return (
    <div className="flex flex-col gap-10">
      <PageHeader
        eyebrow={[t("eyebrow"), `No. ${caseNumber(caseRow.number)}`, klass.name, dates.format(new Date(session.created_at))]}
        title={caseRow.title}
        actions={<ReportToolbar csvHref={`/api/teacher/sessions/${session.id}/csv`} />}
      />

      {!over && (
        <div role="status" className="flex flex-wrap items-center gap-3 rounded-[12px] border border-hairline bg-panel px-4 py-3">
          <span className="flex-1">{t("stillRunning")}</span>
          <StatusStamp status={session.status} />
          <Link href={`/teacher/sessions/${session.id}`} className={buttonVariants({ variant: "secondary", size: "sm" })}>
            {t("backToLive")}
          </Link>
        </div>
      )}

      {/* Wellbeing first: nothing else on the page matters more. */}
      {flagged.length > 0 && (
        <section aria-labelledby="wellbeing-title" className="rounded-[var(--radius-card)] border-2 border-accent p-5">
          <h2 id="wellbeing-title" className="text-h3 font-extrabold">
            {t("wellbeingTitle")}
          </h2>
          <p className="mt-1 text-fg-muted">{t("wellbeingBody")}</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {flagged.map((tm) => (
              <li key={tm.id} className="rounded-full border border-fg px-3 py-1 font-semibold">
                {tm.name} · {t("times", { n: tm.flags.wellbeing })}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="misconception-title" className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card file className="flex flex-col gap-4 p-6">
          <MonoLabel id="misconception-title">{t("misconceptionTitle")}</MonoLabel>
          <p className="text-h3 font-extrabold leading-tight">“{data.misconception.wrong_idea}”</p>
          <div>
            <MonoLabel>{t("correctIdea")}</MonoLabel>
            <p className="mt-1">{data.misconception.correct_idea}</p>
          </div>
          <div className="flex items-center gap-2">
            <MonoLabel>{t("concept")}</MonoLabel>
            <ConceptPill>{caseRow.content.concept.name}</ConceptPill>
          </div>
        </Card>
        <div className="grid grid-cols-2 gap-3">
          <Tile label={t("caughtTile")} value={`${data.counts.caught} / ${data.counts.teams}`} accent />
          <Tile label={t("solvedTile")} value={`${data.counts.solved} / ${data.counts.teams}`} />
          <Tile label={t("accusedTile")} value={`${data.counts.accused} / ${data.counts.teams}`} />
          <Tile label={t("notReachedTile")} value={String(data.counts.teams - data.counts.accused)} />
        </div>
      </section>

      {data.teams.length === 0 ? (
        <Empty>{t("noTeams")}</Empty>
      ) : (
        <>
          <section aria-labelledby="heatmap-title" className="flex flex-col gap-3">
            <h2 id="heatmap-title" className="text-h3 font-extrabold">
              {t("heatmapTitle")}
            </h2>
            <p className="text-fg-muted">{t("heatmapLede")}</p>
            <Heatmap data={data} />
          </section>

          <div className="grid gap-8 lg:grid-cols-2">
            <section aria-labelledby="dist-title" className="flex flex-col gap-3">
              <h2 id="dist-title" className="text-h3 font-extrabold">
                {t("distTitle")}
              </h2>
              <p className="text-fg-muted">{t("distLede")}</p>
              <ScoreDistribution distribution={data.distribution} />
            </section>
            <section aria-labelledby="shift-title" className="flex flex-col gap-3">
              <h2 id="shift-title" className="text-h3 font-extrabold">
                {t("shiftTitle")}
              </h2>
              {data.checks ? (
                <>
                  <p className="text-fg-muted">{t("shiftLede", { max: data.checks.questions * 2 })}</p>
                  <CheckShift data={data} />
                </>
              ) : (
                <Empty>{t("noChecks")}</Empty>
              )}
            </section>
          </div>
        </>
      )}

      <section aria-labelledby="reteach-title" className="flex flex-col gap-3">
        <h2 id="reteach-title" className="text-h3 font-extrabold">
          {t("reteachTitle")}
        </h2>
        {session.report ? (
          <Card className="flex flex-col gap-4 p-6">
            <p className="text-lead">{session.report.summary}</p>
            {session.report.teams_needing_help.length > 0 && (
              <p>
                <span className="font-semibold">{t("needHelp")} </span>
                {session.report.teams_needing_help.join(" · ")}
              </p>
            )}
            <ol className="flex flex-col gap-2">
              {session.report.reteach.map((line, i) => (
                <li key={i} className="flex gap-3">
                  <LetterBadge letter={String(i + 1)} size="sm" />
                  <span>{line}</span>
                </li>
              ))}
            </ol>
          </Card>
        ) : over ? (
          <Empty action={<WriteReportButton sessionId={session.id} />}>{t("noSummary")}</Empty>
        ) : (
          <Empty>{t("summaryAfterEnd")}</Empty>
        )}
      </section>

      {data.standouts.length > 0 && (
        <section aria-labelledby="standouts-title" className="flex flex-col gap-3">
          <h2 id="standouts-title" className="text-h3 font-extrabold">
            {t("standoutsTitle")}
          </h2>
          <ul className="grid gap-3 md:grid-cols-3">
            {data.standouts.map((s) => (
              <li key={s.team}>
                <Card className="flex h-full flex-col gap-3 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold">{s.team}</span>
                    <MonoLabel>{t("score", { n: s.total })}</MonoLabel>
                  </div>
                  <blockquote className="border-l-2 border-fg pl-3 leading-snug">{s.explanation}</blockquote>
                  {s.concept && <MonoLabel>{s.concept}</MonoLabel>}
                </Card>
              </li>
            ))}
          </ul>
        </section>
      )}

      {data.teams.length > 0 && (
        <section aria-labelledby="teams-title" className="flex flex-col gap-3">
          <h2 id="teams-title" className="text-h3 font-extrabold">
            {t("teamsTitle")}
          </h2>
          <p className="text-fg-muted">{t("teamsLede")}</p>
          <ul className="flex flex-col gap-2">
            {data.teams.map((tm) => (
              <li key={tm.id}>
                <details className="group rounded-[var(--radius-card)] border border-hairline bg-surface">
                  <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
                    <span className="font-extrabold">{tm.name}</span>
                    <span className="text-sm text-fg-muted">{tm.members.join(" · ")}</span>
                    <span className="ml-auto flex items-center gap-3">
                      {tm.caught && (
                        <Stamp tone="accent" className="text-xs">
                          {t("caught")}
                        </Stamp>
                      )}
                      <MonoLabel className="text-fg">{tm.best ? t("score", { n: tm.best.total }) : t("noAccusation")}</MonoLabel>
                    </span>
                  </summary>
                  <div className="flex flex-col gap-4 border-t border-hairline px-4 py-4">
                    <MonoLabel>
                      {t("usage", { q: tm.questionsUsed, h: tm.hintsUsed, c: tm.cluesOpened })}
                      {tm.flags.pasted ? ` · ${t("pasted")}` : ""}
                      {tm.flags.blocked ? ` · ${t("blocked", { n: tm.flags.blocked })}` : ""}
                    </MonoLabel>
                    {tm.accusations.length === 0 && <p className="text-fg-muted">{t("noAccusationBody")}</p>}
                    {tm.accusations.map((a, i) => (
                      <div key={a.id} className="flex flex-col gap-3 border-t border-hairline pt-3 first:border-0 first:pt-0">
                        <p className="flex flex-wrap items-center gap-2">
                          <MonoLabel>{t("accusationN", { n: i + 1 })}</MonoLabel>
                          <span className="font-semibold">
                            {t("accused", { name: suspects.get(a.suspectId as "A" | "B" | "C") ?? a.suspectId })} · {a.correct ? t("right") : t("wrong")}
                          </span>
                        </p>
                        <dl className="grid gap-2 text-[0.9375rem] sm:grid-cols-[10rem_1fr]">
                          <dt className="text-fg-muted">{t("cited")}</dt>
                          <dd>{a.citedClueIds.map((c) => clueText.get(c) ?? c).join(" · ") || t("none")}</dd>
                          <dt className="text-fg-muted">{t("conceptNamed")}</dt>
                          <dd>{a.conceptNamed || t("none")}</dd>
                          <dt className="text-fg-muted">{t("explanation")}</dt>
                          <dd>{a.explanation || t("none")}</dd>
                          <dt className="text-fg-muted">{t("aiGrade")}</dt>
                          <dd>
                            {t("rubric", { clue: a.aiScores.clue, concept: a.aiScores.concept, conclusion: a.aiScores.conclusion })}
                            {a.aiCaught ? ` · ${t("caught")}` : ""}
                            {a.teacherFeedback ? ` · ${a.teacherFeedback}` : ""}
                          </dd>
                          {a.overridden && (
                            <>
                              <dt className="font-semibold">{t("yourGrade")}</dt>
                              <dd className="font-semibold">
                                {t("rubric", { clue: a.scores.clue, concept: a.scores.concept, conclusion: a.scores.conclusion })}
                                {a.caught ? ` · ${t("caught")}` : ""}
                                {a.overrideNote ? ` · ${a.overrideNote}` : ""}
                              </dd>
                            </>
                          )}
                        </dl>
                        <OverrideForm sessionId={session.id} accusationId={a.id} scores={a.scores} caught={a.caught} note={a.overrideNote} overridden={a.overridden} />
                      </div>
                    ))}
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Tile({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <Card className="flex flex-col justify-between gap-2 p-4">
      <MonoLabel>{label}</MonoLabel>
      <p className={accent ? "font-display text-[3rem] font-extrabold leading-none text-accent" : "text-h2 font-extrabold leading-none"}>{value}</p>
    </Card>
  );
}
