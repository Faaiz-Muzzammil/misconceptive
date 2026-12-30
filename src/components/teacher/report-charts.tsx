import { useTranslations } from "next-intl";
import { MonoLabel } from "@/components/ui/case-primitives";
import type { CaseCell, CheckCell, ReportData } from "@/lib/teacher/report";
import { cn } from "@/lib/utils";

/**
 * Report charts, plain HTML and CSS (no chart library on the page).
 * Two inks only: the accent for the good outcome (caught, cleared) and ink
 * for the outcome that needs teaching (missed, held, new). Every cell and
 * bar also carries its word or number, so colour is never the only signal,
 * and every chart has a table view.
 */

const CELL_STYLE: Record<CaseCell | CheckCell, string> = {
  caught: "bg-accent text-accent-fg",
  cleared: "bg-accent text-accent-fg",
  missed: "bg-inverse text-inverse-fg",
  held: "bg-inverse text-inverse-fg",
  new: "bg-inverse text-inverse-fg",
  not_reached: "bg-panel text-fg-muted",
  none: "bg-surface text-fg-muted",
};

/** Teams × misconceptions. The table is the chart: cells are filled, labelled and readable by screen readers. */
export function Heatmap({ data }: { data: ReportData }) {
  const t = useTranslations("teacher.report");
  const cols = [{ id: data.misconception.id, wrong_idea: data.misconception.wrong_idea }, ...data.checkColumns];
  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-x-auto rounded-[var(--radius-card)] border border-hairline bg-surface">
        <table className="w-full border-separate border-spacing-[2px] text-[0.9375rem]">
          <caption className="sr-only">{t("heatmapCaption")}</caption>
          <thead>
            <tr>
              <th scope="col" className="px-3 py-2 text-left font-mono text-label uppercase tracking-[0.06em] text-fg-muted">
                {t("team")}
              </th>
              {cols.map((c, i) => (
                <th key={c.id} scope="col" className="min-w-28 px-2 py-2 text-left font-mono text-label uppercase tracking-[0.06em] text-fg-muted">
                  <abbr title={c.wrong_idea} className="no-underline">
                    {i === 0 ? t("thisCase") : t("idea", { n: i })}
                  </abbr>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.teams.map((tm) => (
              <tr key={tm.id}>
                <th scope="row" className="whitespace-nowrap px-3 py-2 text-left font-semibold">
                  {tm.name}
                </th>
                {cols.map((c, i) => {
                  const cell = i === 0 ? tm.caseCell : (tm.checkCells[c.id] ?? "none");
                  return (
                    <td key={c.id} className={cn("rounded-[4px] px-2 py-2 font-mono text-[0.8125rem] font-semibold uppercase tracking-[0.04em]", CELL_STYLE[cell])} title={`${tm.name} · ${c.wrong_idea}`}>
                      {t(`cell.${cell}`)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ol className="flex flex-col gap-1 text-sm text-fg-muted">
        {cols.map((c, i) => (
          <li key={c.id}>
            <span className="font-semibold text-fg">{i === 0 ? t("thisCase") : t("idea", { n: i })}</span> · “{c.wrong_idea}”
          </li>
        ))}
      </ol>
      <p className="text-sm text-fg-muted">{t("cellKey")}</p>
    </div>
  );
}

/** Best total score per team, 0 to 6. One series, so no legend: the title names it. */
export function ScoreDistribution({ distribution }: { distribution: number[] }) {
  const t = useTranslations("teacher.report");
  const max = Math.max(1, ...distribution);
  const total = distribution.reduce((a, b) => a + b, 0);
  if (total === 0) return <p className="rounded-[var(--radius-card)] border border-hairline bg-surface p-5 text-fg-muted">{t("distEmpty")}</p>;
  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-[var(--radius-card)] border border-hairline bg-surface p-5">
        <ul className="flex h-48 items-end justify-around gap-[2px] border-b border-hairline" aria-label={t("distCaption")}>
          {distribution.map((n, score) => (
            <li
              key={score}
              tabIndex={0}
              aria-label={t("distBar", { score, n })}
              className="group relative flex h-full w-10 flex-col items-center justify-end outline-none"
            >
              <span className="mb-1 font-mono text-sm tabular-nums">{n > 0 ? n : ""}</span>
              <span
                className={cn("w-6 rounded-t-[4px] bg-inverse", n === 0 && "h-0")}
                style={n > 0 ? { height: `${(n / max) * 80}%` } : undefined}
              />
              <span
                role="tooltip"
                className="pointer-events-none absolute bottom-full z-10 mb-2 hidden whitespace-nowrap rounded-[8px] bg-inverse px-2.5 py-1.5 text-sm text-inverse-fg group-hover:block group-focus-visible:block"
              >
                {t("distBar", { score, n })}
              </span>
            </li>
          ))}
        </ul>
        <ul className="flex justify-around gap-[2px] pt-2" aria-hidden="true">
          {distribution.map((_, score) => (
            <li key={score} className="w-10 text-center font-mono text-sm tabular-nums text-fg-muted">
              {score}
            </li>
          ))}
        </ul>
        <MonoLabel className="mt-1 block text-center">{t("distAxis")}</MonoLabel>
      </div>
      <TableView caption={t("distCaption")} head={[t("scoreCol"), t("teamsCol")]} rows={distribution.map((n, s) => [String(s), String(n)])} />
    </div>
  );
}

/** Warm up against last check, per team. Hollow ring = warm up, filled dot = last check: shape, not colour, tells them apart. */
export function CheckShift({ data }: { data: ReportData }) {
  const t = useTranslations("teacher.report");
  const c = data.checks!;
  const max = c.questions * 2;
  const score = (x: { answers: number; reasons: number } | null) => (x ? x.answers + x.reasons : null);
  const rows = data.teams.filter((tm) => tm.pre || tm.post);
  const pct = (v: number) => `${(v / max) * 100}%`;
  const delta = c.preAvg !== null && c.postAvg !== null ? Math.round((c.postAvg - c.preAvg) * 10) / 10 : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 min-[26rem]:grid-cols-3">
        <Figure label={t("preAvg")} value={c.preAvg === null ? "·" : `${c.preAvg}`} unit={`/ ${max}`} />
        <Figure label={t("postAvg")} value={c.postAvg === null ? "·" : `${c.postAvg}`} unit={`/ ${max}`} />
        <Figure label={t("shift")} value={delta === null ? "·" : `${delta > 0 ? "+" : ""}${Math.abs(delta)}`} unit={t(delta !== null && delta < 0 ? "pairedLower" : "paired", { n: c.paired })} />
      </div>
      {rows.length > 0 ? (
        <div className="rounded-[var(--radius-card)] border border-hairline bg-surface p-5">
          <div className="mb-3 flex flex-wrap gap-4 text-sm" aria-hidden="true">
            <span className="inline-flex items-center gap-2">
              <span className="size-3 rounded-full border-2 border-fg-muted bg-surface" /> {t("pre")}
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="size-3 rounded-full bg-fg ring-2 ring-surface" /> {t("post")}
            </span>
          </div>
          <ul className="flex flex-col gap-3">
            {rows.map((tm) => {
              const a = score(tm.pre);
              const b = score(tm.post);
              return (
                <li key={tm.id} className="grid grid-cols-[8rem_1fr] items-center gap-3" aria-label={t("shiftRow", { team: tm.name, pre: a ?? "·", post: b ?? "·", max })}>
                  <span className="truncate text-sm font-semibold">{tm.name}</span>
                  <span className="relative h-4" aria-hidden="true">
                    <span className="absolute inset-x-0 top-1/2 h-px bg-hairline" />
                    {a !== null && b !== null && (
                      <span className="absolute top-1/2 h-[2px] -translate-y-1/2 bg-fg" style={{ left: pct(Math.min(a, b)), width: `${(Math.abs(b - a) / max) * 100}%` }} />
                    )}
                    {a !== null && <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-fg-muted bg-surface" style={{ left: pct(a) }} />}
                    {b !== null && <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-fg ring-2 ring-surface" style={{ left: pct(b) }} />}
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="mt-1 grid grid-cols-[8rem_1fr] gap-3" aria-hidden="true">
            <span />
            <span className="flex justify-between font-mono text-sm tabular-nums text-fg-muted">
              <span>0</span>
              <span>{max}</span>
            </span>
          </div>
        </div>
      ) : (
        <p className="text-fg-muted">{t("noCheckAnswers")}</p>
      )}
      <TableView
        caption={t("shiftCaption")}
        head={[t("team"), t("pre"), t("post")]}
        rows={rows.map((tm) => [tm.name, String(score(tm.pre) ?? "·"), String(score(tm.post) ?? "·")])}
      />
    </div>
  );
}

function Figure({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <div className="rounded-[var(--radius-card)] border border-hairline bg-surface p-4">
      <MonoLabel>{label}</MonoLabel>
      <p className="mt-1 text-h3 font-extrabold leading-none">
        {value} <span className="text-sm font-normal text-fg-muted">{unit}</span>
      </p>
    </div>
  );
}

export function TableView({ caption, head, rows }: { caption: string; head: string[]; rows: string[][] }) {
  const t = useTranslations("teacher.report");
  return (
    <details className="text-sm">
      <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold">{t("tableView")}</summary>
      <table className="mt-2 w-full text-left">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-hairline">
            {head.map((h) => (
              <th key={h} scope="col" className="py-1.5 pr-4 font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-hairline">
              {r.map((cell, j) => (
                <td key={j} className="py-1.5 pr-4 tabular-nums">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
