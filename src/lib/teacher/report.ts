import type { Case } from "@/lib/case/schema";
import { deriveTeamState } from "@/lib/game/derive";
import { type RubricScores, total } from "@/lib/game/scoring";
import type { AccusationRow, CheckRow, EventPayloads, EventRow, Misconception, SessionRow, TeamRow } from "@/lib/domain";

/**
 * Teacher report data (brief section 9), folded from the event log, the
 * accusations (for teacher overrides) and the checks. Pure, so every number
 * on the report page is unit tested. The misconception, not the score, is
 * the centre of the report (discovery recommendation 2).
 */

export type CaseCell = "caught" | "missed" | "not_reached";
export type CheckCell = "held" | "cleared" | "new" | "none";

export interface ReportAccusation {
  id: string;
  suspectId: string;
  correct: boolean;
  /** Teacher override when set, else the AI grade. */
  scores: RubricScores;
  total: number;
  caught: boolean;
  aiScores: RubricScores;
  aiCaught: boolean;
  overridden: boolean;
  overrideNote: string;
  conceptNamed: string;
  explanation: string;
  citedClueIds: string[];
  pasted: boolean;
  teacherFeedback: string;
}

export interface ReportTeam {
  id: string;
  name: string;
  members: string[];
  solved: boolean;
  caught: boolean;
  best: ReportAccusation | null;
  accusations: ReportAccusation[];
  questionsUsed: number;
  hintsUsed: number;
  cluesOpened: number;
  /** Two tier checks: correct answers and correct reasons, out of the number of questions. */
  pre: { answers: number; reasons: number } | null;
  post: { answers: number; reasons: number } | null;
  caseCell: CaseCell;
  checkCells: Record<string, CheckCell>;
  flags: { wellbeing: number; blocked: number; pasted: boolean };
}

export interface ReportData {
  misconception: Pick<Misconception, "id" | "wrong_idea" | "correct_idea">;
  /** Other bank misconceptions the checks can reveal, in column order. */
  checkColumns: { id: string; wrong_idea: string }[];
  teams: ReportTeam[];
  counts: { teams: number; caught: number; solved: number; accused: number };
  /** Index = best total score 0 to 6; teams with no accusation are left out. */
  distribution: number[];
  checks: { questions: number; preAvg: number | null; postAvg: number | null; paired: number } | null;
  standouts: { team: string; total: number; concept: string; explanation: string }[];
}

export interface ReportInput {
  session: SessionRow;
  content: Case;
  teams: TeamRow[];
  events: EventRow[];
  accusations: AccusationRow[];
  checks: CheckRow[];
  bank: Misconception[];
}

export function buildReport({ session, content, teams, events, accusations, checks, bank }: ReportInput): ReportData {
  const byTeam = new Map<string, EventRow[]>();
  for (const e of events) byTeam.set(e.team_id, [...(byTeam.get(e.team_id) ?? []), e]);
  const accById = new Map(accusations.map((a) => [a.id, a]));
  const gated = new Set(content.clues.filter((c) => c.unlock.type === "concept_gate").map((c) => c.id));
  const questionCount = checks[0]?.questions.length ?? 0;

  // Which bank misconceptions each check option can reveal.
  const checkMisconceptions = new Set<string>();
  for (const c of checks) for (const q of c.questions) for (const o of [...q.answers, ...q.reasons]) if (o.misconception_id) checkMisconceptions.add(o.misconception_id);
  checkMisconceptions.delete(content.misconception.id);
  const checkColumns = [...checkMisconceptions].map((id) => ({ id, wrong_idea: bank.find((m) => m.id === id)?.wrong_idea ?? id }));

  const reportTeams: ReportTeam[] = teams.map((team) => {
    const log = byTeam.get(team.id) ?? [];
    const state = deriveTeamState(log, session.settings.max_accusations);

    const accs: ReportAccusation[] = state.accusations.map((g) => {
      const row = accById.get(g.id);
      const o = row?.teacher_override ?? null;
      const scores = o?.scores ?? g.scores;
      return {
        id: g.id,
        suspectId: g.suspect_id,
        correct: g.correct,
        scores,
        total: total(scores),
        caught: o ? o.misconception_caught : g.misconception_caught,
        aiScores: g.scores,
        aiCaught: g.misconception_caught,
        overridden: Boolean(o),
        overrideNote: o?.note ?? "",
        conceptNamed: g.concept_named,
        explanation: g.explanation,
        citedClueIds: g.cited_clue_ids,
        pasted: g.pasted,
        teacherFeedback: row?.feedback?.teacher ?? "",
      };
    });
    const best = accs.reduce<ReportAccusation | null>((b, a) => (!b || a.total > b.total || (a.total === b.total && a.caught) ? a : b), null);
    const caught = accs.some((a) => a.caught);

    const checkPayloads = log.filter((e): e is EventRow & { type: "check_answered" } => e.type === "check_answered");
    const pre = checkPayloads.find((e) => e.payload.phase === "pre")?.payload;
    const post = checkPayloads.find((e) => e.payload.phase === "post")?.payload;
    const checkCells: Record<string, CheckCell> = {};
    for (const { id } of checkColumns) checkCells[id] = checkCell(id, pre, post);

    const flags = log.filter((e): e is EventRow & { type: "input_flagged" } => e.type === "input_flagged");
    return {
      id: team.id,
      name: team.name,
      members: team.members.map((m) => m.nickname),
      solved: state.outcome === "solved",
      caught,
      best,
      accusations: accs,
      questionsUsed: state.questionsUsed,
      hintsUsed: state.hints.length,
      cluesOpened: state.unlockedClueIds.filter((id) => gated.has(id)).length,
      pre: pre ? { answers: pre.correct_answers, reasons: pre.correct_reasons } : null,
      post: post ? { answers: post.correct_answers, reasons: post.correct_reasons } : null,
      caseCell: caught ? "caught" : accs.length ? "missed" : "not_reached",
      checkCells,
      flags: {
        wellbeing: flags.filter((f) => f.payload.reason === "wellbeing").length,
        blocked: flags.filter((f) => f.payload.reason !== "wellbeing").length,
        pasted: accs.some((a) => a.pasted),
      },
    };
  });

  const distribution = Array.from({ length: 7 }, () => 0);
  for (const t of reportTeams) if (t.best) distribution[t.best.total] += 1;

  const pres = reportTeams.flatMap((t) => (t.pre ? [t.pre.answers + t.pre.reasons] : []));
  const posts = reportTeams.flatMap((t) => (t.post ? [t.post.answers + t.post.reasons] : []));
  const avg = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);

  const standouts = reportTeams
    .flatMap((t) => (t.best && t.best.caught && !t.best.pasted ? [{ team: t.name, total: t.best.total, concept: t.best.conceptNamed, explanation: t.best.explanation }] : []))
    .sort((a, b) => b.total - a.total || b.explanation.length - a.explanation.length)
    .slice(0, 3);

  return {
    misconception: { id: content.misconception.id, wrong_idea: content.misconception.wrong_idea, correct_idea: content.misconception.correct_idea },
    checkColumns,
    teams: reportTeams,
    counts: {
      teams: reportTeams.length,
      caught: reportTeams.filter((t) => t.caught).length,
      solved: reportTeams.filter((t) => t.solved).length,
      accused: reportTeams.filter((t) => t.accusations.length > 0).length,
    },
    distribution,
    checks: questionCount
      ? { questions: questionCount, preAvg: avg(pres), postAvg: avg(posts), paired: reportTeams.filter((t) => t.pre && t.post).length }
      : null,
    standouts,
  };
}

type CheckPayload = EventPayloads["check_answered"] | undefined;

/** held: still chosen in the latest check · cleared: chosen before, not after · new: only after · none. */
function checkCell(id: string, pre: CheckPayload, post: CheckPayload): CheckCell {
  const before = pre?.misconceptions.includes(id) ?? false;
  const after = post?.misconceptions.includes(id) ?? false;
  if (post) {
    if (before && after) return "held";
    if (before) return "cleared";
    if (after) return "new";
    return "none";
  }
  return before ? "held" : "none";
}

/* CSV ----------------------------------------------------------------------- */

const CSV_HEAD = [
  "team",
  "members",
  "misconception_caught",
  "solved",
  "best_total",
  "clue",
  "concept",
  "conclusion",
  "teacher_override",
  "accusations",
  "questions_used",
  "hints_used",
  "clues_opened",
  "pre_answers",
  "pre_reasons",
  "post_answers",
  "post_reasons",
  "pasted",
  "concept_named",
  "explanation",
];

/** One row per team. Cells starting with = + @ or a tab are prefixed so spreadsheets never run them as formulas. */
export function reportCsv(r: ReportData): string {
  const cell = (v: string | number | boolean | null) => {
    let s = v === null ? "" : String(v);
    if (/^[=+@\t\r]/.test(s) || /^-/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = r.teams.map((t) =>
    [
      t.name,
      t.members.join(" · "),
      t.caught,
      t.solved,
      t.best?.total ?? null,
      t.best?.scores.clue ?? null,
      t.best?.scores.concept ?? null,
      t.best?.scores.conclusion ?? null,
      t.best?.overridden ?? false,
      t.accusations.length,
      t.questionsUsed,
      t.hintsUsed,
      t.cluesOpened,
      t.pre?.answers ?? null,
      t.pre?.reasons ?? null,
      t.post?.answers ?? null,
      t.post?.reasons ?? null,
      t.flags.pasted,
      t.best?.conceptNamed ?? null,
      t.best?.explanation ?? null,
    ]
      .map(cell)
      .join(","),
  );
  return [CSV_HEAD.join(","), ...rows].join("\r\n") + "\r\n";
}
