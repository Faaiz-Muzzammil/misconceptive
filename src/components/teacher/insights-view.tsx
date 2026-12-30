import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Card, LetterBadge } from "@/components/ui/case-primitives";
import { MIN_TEAMS, type NextStep } from "@/lib/teacher/insights";
import { DEFAULT_PERIOD, type InsightsPage, PERIODS } from "@/lib/teacher/service";
import { cn } from "@/lib/utils";
import { ClassCounts, GateAnswers, IdeasChart, Meter, RubricChart, StagesChart, TimelineChart } from "./insights-charts";
import { PrintPlanButton } from "./insights-states";
import { StudentList } from "./insights-students";
import { Empty, Select } from "./ui";

/**
 * The dashboard body, shared by the all classes page and the page for one
 * class. Order follows what a teacher needs: children first, then one lesson
 * plan to follow, then every wrong idea with its own teaching notes. The raw
 * numbers stay folded at the end. The wrong idea leads, not the score.
 * Printing gives the plan only, as a sheet to take to class.
 */
export function InsightsView({ page, basePath }: { page: InsightsPage; basePath: string }) {
  const t = useTranslations("teacher.insights");
  const { data, klass, filter } = page;
  const filtered = Boolean(filter.topicId) || filter.days !== DEFAULT_PERIOD;
  const flagged = data.timeline.filter((s) => s.wellbeing > 0).reverse();

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-4">
        <Filters page={page} basePath={basePath} filtered={filtered} />
        <p role="status" className="text-sm text-fg-muted">
          {t("scope", { sessions: data.sessions, teams: data.teams })}
          {page.running > 0 && ` · ${t("running", { n: page.running })}`}
        </p>
        {data.teams > 0 && (
          <p className="max-w-3xl text-lead">
            {t("headline", { n: data.caught, of: data.teams })} {data.shift && t("headlineShift", { before: data.shift.before, after: data.shift.after, n: data.shift.paired })}
          </p>
        )}
      </div>

      {flagged.length > 0 && (
        <section aria-labelledby="wellbeing-title" className="rounded-[var(--radius-card)] border-2 border-accent p-5 print:hidden">
          <h2 id="wellbeing-title" className="text-h3 font-extrabold">
            {t("wellbeingTitle")}
          </h2>
          <p className="mt-1 text-fg-muted">{t("wellbeingBody")}</p>
          <ul className="mt-3 flex flex-col items-start gap-1">
            {flagged.map((s) => (
              <li key={s.id}>
                <Link href={`/teacher/sessions/${s.id}/report`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
                  {t("wellbeingItem", { className: s.className, caseTitle: s.caseTitle, n: s.wellbeing })}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {data.teams === 0 ? (
        <Empty
          action={
            <Link href={filtered ? basePath : klass ? `/teacher/run?class=${klass.id}` : "/teacher/run"} className={buttonVariants({ variant: "secondary", size: "sm" })}>
              {filtered ? t("clear") : t("run")}
            </Link>
          }
        >
          {filtered ? t("emptyFiltered") : t("empty")}
        </Empty>
      ) : (
        <>
          <Plan page={page} />

          <Section id="students" title={t("studentsTitle")} lede={t("studentsLede")}>
            <StudentList students={data.students} showClass={!klass} />
          </Section>

          {data.ideas.length > 0 && (
            <Section id="ideas" title={t("ideasTitle")} lede={t("ideasLede")}>
              <IdeasChart ideas={data.ideas} gates={data.gates} minTeams={MIN_TEAMS} showClasses={!klass} />
            </Section>
          )}

          {!klass && data.classes.length > 0 && (
            <Section id="classes" title={t("classesTitle")}>
              <ClassTable page={page} />
            </Section>
          )}

          <Section id="timeline" title={t("timelineTitle")} lede={t("timelineLede")}>
            <TimelineChart sessions={data.timeline} />
          </Section>

          <details className="rounded-[var(--radius-card)] border border-hairline bg-surface px-5 print:hidden">
            <summary className="flex min-h-12 cursor-pointer items-center font-semibold">{t("numbersTitle")}</summary>
            <div className="flex flex-col gap-8 pb-5 pt-3">
              <div className="grid gap-8 lg:grid-cols-2">
                <Section id="stages" title={t("stagesTitle")} lede={t("stagesLede")}>
                  <StagesChart data={data} />
                </Section>
                <Section id="rubric" title={t("rubricTitle")} lede={t("rubricLede")}>
                  <RubricChart rubric={data.rubric} />
                </Section>
              </div>
              <Section id="how" title={t("howTitle")}>
                <ul className="flex max-w-3xl flex-col gap-2 text-fg-muted">
                  {(t.raw("how") as string[]).map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </Section>
            </div>
          </details>
        </>
      )}
    </div>
  );
}

function Section({ id, title, lede, children }: { id: string; title: string; lede?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`${id}-title`} className={cn("flex min-w-0 flex-col gap-4", id !== "next" && "print:hidden")}>
      <div>
        <h2 id={`${id}-title`} className="text-h3 font-extrabold">
          {title}
        </h2>
        {lede && <p className="mt-1 max-w-3xl text-fg-muted">{lede}</p>}
      </div>
      {children}
    </section>
  );
}

/** Choices live in the URL, so a view can be bookmarked and works without JavaScript. */
function Filters({ page, basePath, filtered }: { page: InsightsPage; basePath: string; filtered: boolean }) {
  const t = useTranslations("teacher.insights");
  return (
    <form method="get" action={basePath} aria-label={t("filters")} className="flex flex-wrap items-end gap-3 print:hidden">
      <label className="flex w-full flex-col gap-1.5 text-sm font-semibold sm:w-60">
        {t("topic")}
        <Select name="topic" defaultValue={page.filter.topicId ?? ""}>
          <option value="">{t("everyTopic")}</option>
          {page.topics.map((tp) => (
            <option key={tp.id} value={tp.id}>
              {tp.concept}
            </option>
          ))}
        </Select>
      </label>
      <label className="flex w-full flex-col gap-1.5 text-sm font-semibold sm:w-44">
        {t("period")}
        <Select name="days" defaultValue={String(page.filter.days)}>
          {PERIODS.map((d) => (
            <option key={d} value={d}>
              {t(`days.${d}`)}
            </option>
          ))}
        </Select>
      </label>
      <button type="submit" className={buttonVariants({ variant: "secondary" })}>
        {t("apply")}
      </button>
      {filtered && (
        <Link href={basePath} className={buttonVariants({ variant: "ghost" })}>
          {t("clear")}
        </Link>
      )}
    </form>
  );
}

interface PlanStep {
  key: string;
  title: string;
  /** What to say or do, readable aloud. */
  say: string;
  /** Why this step is here, from the numbers or from the misconception bank. */
  why: string;
  extra?: ReactNode;
}

/**
 * The next lesson as one list to follow from top to bottom: ask, explain,
 * practise, then check again. Every step says what to do and why it is there,
 * so nothing has to be pieced together from the charts below.
 */
function Plan({ page }: { page: InsightsPage }) {
  const t = useTranslations("teacher.insights");
  const { data, klass, freshCase } = page;
  if (data.next.length === 0) {
    return (
      <Section id="next" title={t("nextTitle")}>
        <Empty>{t("nextClear")}</Empty>
      </Section>
    );
  }

  const idea = data.next.find((s) => s.kind === "idea")?.idea;
  // On the page for every class, start with the class that needs it most.
  const target = klass ?? idea?.classes.find((k) => k.open > 0);
  const steps = data.next.flatMap((s): PlanStep[] => planSteps(s, t));

  return (
    <Section id="next" title={t("nextTitle")} lede={t("nextLede")}>
      <Card file className="flex flex-col gap-6 p-5 sm:p-8">
        {idea && (
          <div className="flex flex-col gap-3 border-b border-hairline pb-6">
            <h3 className="font-semibold">{t("step.idea")}</h3>
            <p className="max-w-3xl text-h2 font-extrabold">“{idea.wrongIdea}”</p>
            <p className="text-fg-muted">{t("step.ideaWhy", { open: idea.open, seen: idea.seen })}</p>
            {!klass && target && <ClassCounts classes={idea.classes} />}
          </div>
        )}
        <ol className="flex flex-col gap-6">
          {steps.map((s, i) => (
            <li key={s.key} className="flex break-inside-avoid gap-4">
              <LetterBadge letter={String(i + 1)} />
              <div className="flex min-w-0 max-w-3xl flex-col gap-1.5 pt-1">
                <h3 className="font-semibold text-accent">{s.title}</h3>
                <p className="text-lg font-semibold leading-snug">{s.say}</p>
                <p className="text-fg-muted">{s.why}</p>
                {s.extra}
              </div>
            </li>
          ))}
          {idea && (
            <li className="flex break-inside-avoid gap-4">
              <LetterBadge letter={String(steps.length + 1)} />
              <div className="flex min-w-0 max-w-3xl flex-col items-start gap-1.5 pt-1">
                <h3 className="font-semibold text-accent">{t("step.again")}</h3>
                <p className="text-lg font-semibold leading-snug">{freshCase ? t("step.againRun", { title: freshCase.title }) : t("step.againWrite")}</p>
                <p className="text-fg-muted">{t("step.againWhy")}</p>
                <Link
                  href={freshCase ? `/teacher/run?case=${freshCase.id}${target ? `&class=${target.id}` : ""}` : `/teacher/cases/new?idea=${idea.id}`}
                  className={cn(buttonVariants({ variant: "brand" }), "mt-2 print:hidden")}
                >
                  {freshCase ? t("step.runFresh") : t("step.write")}
                </Link>
              </div>
            </li>
          )}
        </ol>
        <PrintPlanButton />
      </Card>
    </Section>
  );
}

function planSteps(step: NextStep, t: ReturnType<typeof useTranslations<"teacher.insights">>): PlanStep[] {
  if (step.kind === "idea") {
    return [
      { key: "ask", title: t("step.ask"), say: step.idea.probe, why: t("step.askWhy") },
      { key: "science", title: t("step.science"), say: step.idea.correctIdea, why: t("step.scienceWhy", { why: step.idea.why }) },
    ];
  }
  if (step.kind === "gate") {
    const { gate } = step;
    return [{ key: "gate", title: t("step.gate"), say: gate.question, why: t("step.gateWhy", { first: gate.firstTry, tried: gate.tried }), extra: <GateAnswers gate={gate} /> }];
  }
  return [
    {
      key: "reasoning",
      title: t("step.reasoning"),
      say: t(`step.partAsk.${step.part}`),
      why: `${t("step.reasoningWhy", { guessed: step.guessed, solved: step.solved })} ${t(`step.part.${step.part}`)}`,
    },
  ];
}

function ClassTable({ page }: { page: InsightsPage }) {
  const t = useTranslations("teacher.insights");
  const head = "whitespace-nowrap px-4 py-3 text-left text-sm font-semibold text-fg-muted";
  return (
    <div className="overflow-x-auto rounded-[var(--radius-card)] border border-hairline bg-surface">
      <table className="w-full min-w-[52rem] text-[0.9375rem]">
        <caption className="sr-only">{t("classesCaption")}</caption>
        <thead>
          <tr className="border-b border-hairline">
            {[t("class"), t("sessionsCol"), t("teamsCol"), t("caught"), t("shiftCol"), t("topIdeaCol")].map((h) => (
              <th key={h} scope="col" className={head}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-hairline">
          {page.data.classes.map((k) => (
            <tr key={k.id}>
              <th scope="row" className="px-4 py-2 text-left font-semibold">
                <Link href={`/teacher/classes/${k.id}`} className="inline-flex min-h-11 items-center underline underline-offset-4">
                  {k.name}
                </Link>
              </th>
              <td className="px-4 py-2 tabular-nums">{k.sessions}</td>
              <td className="px-4 py-2 tabular-nums">{k.teams}</td>
              <td className="min-w-40 px-4 py-2">
                <span className="mb-1 block font-mono text-sm tabular-nums">{t("ofN", { n: k.caught, of: k.teams })}</span>
                <Meter value={k.caught} of={k.teams} />
              </td>
              <td className="whitespace-nowrap px-4 py-2 tabular-nums">{k.shift ? `${k.shift.before}% → ${k.shift.after}%` : t("none")}</td>
              <td className="min-w-52 px-4 py-2">{k.topIdea ? `“${k.topIdea}”` : t("allClear")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
