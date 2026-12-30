import Link from "next/link";
import { useTranslations } from "next-intl";
import type { GateInsight, IdeaInsight, Insights, RubricPart, SessionInsight } from "@/lib/teacher/insights";
import { MonoLabel } from "@/components/ui/case-primitives";
import { percent } from "@/lib/teacher/insights";
import { TableView } from "./report-charts";

/**
 * Dashboard charts, plain HTML and CSS like the report charts. One ink for
 * every bar (the accent), so no chart needs a colour key. Every mark has its
 * count written beside it, and every chart has a table view or is a table.
 */

const BOX = "rounded-[var(--radius-card)] border border-hairline bg-surface p-5";
const TIP =
  "pointer-events-none absolute bottom-full z-10 mb-2 hidden w-max max-w-64 rounded-[8px] bg-inverse px-2.5 py-1.5 text-left text-sm text-inverse-fg group-hover:block group-focus-visible:block";

/** Horizontal bar on a hairline track. The number next to it carries the value. */
export function Meter({ value, of }: { value: number; of: number }) {
  return (
    <span aria-hidden="true" className="relative block h-3 w-full">
      <span className="absolute inset-x-0 bottom-0 h-px bg-hairline-strong" />
      {value > 0 && <span className="absolute inset-y-0 left-0 rounded-r-[4px] bg-accent" style={{ width: `${Math.min(100, (value / of) * 100)}%` }} />}
    </span>
  );
}

/** Warm up → last check per wrong idea. Ring = before, dot = after: shape tells them apart, as in the session report. */
export function IdeasChart({ ideas, gates, minTeams, showClasses }: { ideas: IdeaInsight[]; gates: GateInsight[]; minTeams: number; showClasses: boolean }) {
  const t = useTranslations("teacher.insights");
  return (
    <div className="flex flex-col gap-3">
      <div className={BOX}>
        <div className="mb-4 flex flex-wrap gap-x-5 gap-y-1 text-sm" aria-hidden="true">
          <span className="inline-flex items-center gap-2">
            <span className="size-3 rounded-full border-2 border-fg-muted bg-surface" /> {t("before")}
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="size-3 rounded-full bg-accent" /> {t("after")}
          </span>
        </div>
        <ol className="flex flex-col divide-y divide-hairline">
          {ideas.map((i) => (
            <li key={i.id} className="grid gap-x-8 gap-y-2 py-4 first:pt-0 last:pb-0 md:grid-cols-[1fr_1fr] md:items-center">
              <div className="min-w-0">
                <p className="font-semibold leading-snug">“{i.wrongIdea}”</p>
                <p className="mt-0.5 text-sm text-fg-muted">
                  {i.open > 0 ? t("stillShow", { open: i.open, seen: i.seen }) : t("noneShow")}
                  {i.inCase && ` · ${t("inCase", { caught: i.inCase.caught, teams: i.inCase.teams })}`}
                  {i.seen < minTeams && ` · ${t("fewTeams")}`}
                </p>
              </div>
              {i.checks ? <Dumbbell {...i.checks} /> : <p className="text-sm text-fg-muted">{t("noPair")}</p>}
              <TeachNotes idea={i} gates={gates.filter((g) => g.misconceptionId === i.id)} showClasses={showClasses} />
            </li>
          ))}
        </ol>
        <div className="mt-1 hidden grid-cols-2 gap-x-8 md:grid" aria-hidden="true">
          <span />
          <span className="mx-2 flex justify-between font-mono text-sm tabular-nums text-fg-muted">
            <span>0%</span>
            <span>100%</span>
          </span>
        </div>
      </div>
      <TableView
        caption={t("ideasCaption")}
        head={[t("ideaCol"), t("stillCol"), t("beforeCol"), t("afterCol"), t("caughtCol")]}
        rows={ideas.map((i) => [
          i.wrongIdea,
          t("ofN", { n: i.open, of: i.seen }),
          i.checks ? t("ofN", { n: i.checks.before, of: i.checks.paired }) : t("none"),
          i.checks ? t("ofN", { n: i.checks.after, of: i.checks.paired }) : t("none"),
          i.inCase ? t("ofN", { n: i.inCase.caught, of: i.inCase.teams }) : t("none"),
        ])}
      />
    </div>
  );
}

/** Everything needed to teach one idea, folded under its row: who shows it, what to ask, and the questions teams got wrong. */
function TeachNotes({ idea, gates, showClasses }: { idea: IdeaInsight; gates: GateInsight[]; showClasses: boolean }) {
  const t = useTranslations("teacher.insights");
  return (
    <details className="md:col-span-2">
      <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4">
        {t("teachThis")}
        <span className="sr-only">: {idea.wrongIdea}</span>
      </summary>
      <div className="grid gap-x-8 gap-y-5 pb-2 pt-2 md:grid-cols-2">
        <dl className="flex flex-col gap-4">
          {(
            [
              ["ask", idea.probe],
              ["science", idea.correctIdea],
              ["believe", idea.why],
            ] as const
          ).map(([k, text]) => (
            <div key={k}>
              <dt className="text-sm font-semibold text-fg-muted">{t(`step.${k}`)}</dt>
              <dd className="mt-0.5">{text}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-col gap-5">
          {showClasses && <ClassCounts classes={idea.classes} />}
          {gates.map((g) => (
            <div key={g.key}>
              <MonoLabel>{g.caseTitle}</MonoLabel>
              <p className="font-semibold">{g.question}</p>
              <p className="text-sm text-fg-muted">{t("gateMeta", { first: g.firstTry, tried: g.tried, avg: g.avgTries })}</p>
              <GateAnswers gate={g} />
            </div>
          ))}
          <Link href={`/teacher/cases/new?idea=${idea.id}`} className="inline-flex min-h-11 items-center self-start font-semibold underline underline-offset-4">
            {t("step.write")}
          </Link>
        </div>
      </div>
    </details>
  );
}

/** Which classes still show an idea, the one that needs it most first. */
export function ClassCounts({ classes }: { classes: IdeaInsight["classes"] }) {
  const t = useTranslations("teacher.insights");
  return (
    <div>
      <p className="text-sm font-semibold text-fg-muted">{t("byClass")}</p>
      <ul className="flex flex-wrap gap-x-6">
        {classes.map((k) => (
          <li key={k.id}>
            <Link href={`/teacher/classes/${k.id}`} className="inline-flex min-h-11 items-center gap-2">
              <span className="font-semibold underline underline-offset-4">{k.name}</span>
              <span className="font-mono text-sm tabular-nums">{t("ofN", { n: k.open, of: k.seen })}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** What teams wrote for a locked clue question, next to a good answer. */
export function GateAnswers({ gate }: { gate: GateInsight }) {
  const t = useTranslations("teacher.insights");
  return (
    <dl className="mt-1 flex flex-col gap-2">
      {gate.wrongAnswers.length > 0 && (
        <div>
          <dt className="text-sm font-semibold text-fg-muted">{t("gateWrong")}</dt>
          {gate.wrongAnswers.map((a) => (
            <dd key={a} className="[overflow-wrap:anywhere]">
              “{a}”
            </dd>
          ))}
        </div>
      )}
      <div>
        <dt className="text-sm font-semibold text-fg-muted">{t("gateAnswer")}</dt>
        <dd>{gate.acceptedIdea}</dd>
      </div>
    </dl>
  );
}

function Dumbbell({ paired, before, after }: { paired: number; before: number; after: number }) {
  const t = useTranslations("teacher.insights");
  const a = percent(before, paired);
  const b = percent(after, paired);
  const tip = t("ideaTip", { before, after, n: paired });
  return (
    <div tabIndex={0} role="img" aria-label={tip} className="group relative flex h-11 items-center px-2">
      <span className="relative block h-4 w-full">
        <span className="absolute inset-x-0 top-1/2 h-px bg-hairline-strong" />
        {a !== b && <span className="absolute top-1/2 h-[2px] -translate-y-1/2 bg-accent" style={{ left: `${Math.min(a, b)}%`, width: `${Math.abs(a - b)}%` }} />}
        {/* The ring is larger than the dot, so both still show when nothing moved. */}
        <span className="absolute top-1/2 size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-fg-muted bg-surface" style={{ left: `${a}%` }} />
        <span className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent" style={{ left: `${b}%` }} />
      </span>
      <span aria-hidden="true" className={`${TIP} left-2`}>
        {tip}
      </span>
    </div>
  );
}

const STAGES = ["teams", "opened", "accused", "solved", "caught"] as const;

/** How far teams get. Already labelled with its counts, so the list is its own table. */
export function StagesChart({ data }: { data: Insights }) {
  const t = useTranslations("teacher.insights");
  return (
    <ul className={`${BOX} flex flex-col gap-4`}>
      {STAGES.map((s) => (
        <li key={s}>
          <p className="mb-1.5 flex items-baseline justify-between gap-3 text-[0.9375rem]">
            <span>{t(`stage.${s}`)}</span>
            <span className="shrink-0 font-mono text-sm tabular-nums">
              {t("ofN", { n: data[s], of: data.teams })} · {percent(data[s], data.teams)}%
            </span>
          </p>
          <Meter value={data[s]} of={data.teams} />
        </li>
      ))}
    </ul>
  );
}

const PARTS: RubricPart[] = ["clue", "concept", "conclusion"];

export function RubricChart({ rubric }: { rubric: Insights["rubric"] }) {
  const t = useTranslations("teacher.insights");
  if (!rubric) return <p className={`${BOX} text-fg-muted`}>{t("rubricEmpty")}</p>;
  return (
    <ul className={`${BOX} flex flex-col gap-4`}>
      {PARTS.map((p) => (
        <li key={p}>
          <p className="mb-1.5 flex items-baseline justify-between gap-3 text-[0.9375rem]">
            <span>{t(`part.${p}`)}</span>
            <span className="shrink-0 font-mono text-sm tabular-nums">{t("outOf2", { n: rubric[p] })}</span>
          </p>
          <Meter value={rubric[p]} of={2} />
        </li>
      ))}
    </ul>
  );
}

/** Newest sessions that fit on the chart. */
const TIMELINE_MAX = 12;

/** Separate bars, not a line: each session can be another class and another case, so there is no single trend to draw. */
export function TimelineChart({ sessions }: { sessions: SessionInsight[] }) {
  const t = useTranslations("teacher.insights");
  const dates = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });
  const shown = sessions.slice(-TIMELINE_MAX);
  const date = (s: SessionInsight) => dates.format(new Date(s.createdAt));
  return (
    <div className="flex flex-col gap-3">
      <div className={BOX}>
        {/* Top padding leaves room for the tooltip inside the scroll area. */}
        <ul className="flex gap-1 overflow-x-auto pt-16">
          {shown.map((s, i) => (
            <li key={s.id} className="min-w-14 flex-1">
              <Link
                href={`/teacher/sessions/${s.id}/report`}
                aria-label={t("timelineBar", { caseTitle: s.caseTitle, className: s.className, date: date(s), caught: s.caught, teams: s.teams })}
                className="group relative flex flex-col items-center rounded-[4px] outline-offset-[-2px]"
              >
                <span className="flex h-36 w-full flex-col items-center justify-end border-b border-hairline-strong">
                  <span className="mb-1 font-mono text-sm tabular-nums">
                    {s.caught}/{s.teams}
                  </span>
                  {s.caught > 0 && <span className="w-6 rounded-t-[4px] bg-accent transition-opacity duration-150 group-hover:opacity-80" style={{ height: `${(s.caught / s.teams) * 80}%` }} />}
                </span>
                <span className="whitespace-nowrap pt-2 text-center font-mono text-xs text-fg-muted">{date(s)}</span>
                <span aria-hidden="true" className={`${TIP} -mb-8 ${i < shown.length / 2 ? "left-0" : "right-0"}`}>
                  {t("timelineTip", { caseTitle: s.caseTitle, className: s.className })}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      {sessions.length > TIMELINE_MAX && <p className="text-sm text-fg-muted">{t("timelineMore", { n: TIMELINE_MAX })}</p>}
      <TableView
        caption={t("timelineCaption")}
        head={[t("dateCol"), t("sessionCol"), t("class"), t("caughtTeams")]}
        rows={sessions.map((s) => [date(s), s.caseTitle, s.className, t("ofN", { n: s.caught, of: s.teams })])}
      />
    </div>
  );
}
