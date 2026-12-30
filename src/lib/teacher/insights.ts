import type { AccusationRow, CaseRow, CheckRow, ClassRow, EventRow, Grade, Misconception, SessionRow, TeamRow } from "@/lib/domain";
import { buildReport, type ReportTeam } from "./report";
import { studentInsights, type StudentInsight } from "./students";

/**
 * Insights across many sessions, for one class or for all of them. Each
 * session is folded by buildReport (so teacher overrides count here too) and
 * then added up. Pure, so every number on the dashboards is unit tested.
 *
 * The unit is a team in one session, and a team that plays twice counts
 * twice. The one exception is `students`, which lists names: see students.ts.
 */

/** One finished session with everything needed to read it. */
export interface PlayedSession {
  session: SessionRow;
  klass: ClassRow;
  caseRow: CaseRow;
  teams: TeamRow[];
  /** Empty when the checks were off for this session. */
  checks: CheckRow[];
}

export interface InsightsInput {
  played: PlayedSession[];
  events: EventRow[];
  accusations: AccusationRow[];
  bank: Misconception[];
}

export interface IdeaInsight {
  id: string;
  topicId: string;
  wrongIdea: string;
  correctIdea: string;
  why: string;
  probe: string;
  /** Teams with any evidence about this idea, and how many still showed it the last time we looked. */
  seen: number;
  open: number;
  /** Cases built on this idea. Null when it only came up in the checks. */
  inCase: { teams: number; accused: number; caught: number } | null;
  /** Teams that did both checks: how many chose this idea before and after. */
  checks: { paired: number; before: number; after: number } | null;
  /** The same count per class, the class that needs it most first. */
  classes: { id: string; name: string; seen: number; open: number }[];
}

export type RubricPart = "clue" | "concept" | "conclusion";

export interface GateInsight {
  key: string;
  /** The wrong idea its case is built on, so the question can sit beside that idea. */
  misconceptionId: string;
  topicId: string;
  caseTitle: string;
  question: string;
  acceptedIdea: string;
  tried: number;
  opened: number;
  firstTry: number;
  avgTries: number;
  /** Up to three different answers that did not open the clue, newest first. */
  wrongAnswers: string[];
}

export interface SessionInsight {
  id: string;
  classId: string;
  className: string;
  caseTitle: string;
  caseNumber: number;
  createdAt: string;
  teams: number;
  caught: number;
  wellbeing: number;
}

export interface ClassInsight {
  id: string;
  name: string;
  grade: Grade;
  sessions: number;
  teams: number;
  caught: number;
  shift: Shift | null;
  topIdea: string | null;
}

/** Check scores as a share of the full mark, 0 to 100, for teams that did both checks. */
export interface Shift {
  paired: number;
  before: number;
  after: number;
}

export type NextStep =
  | { kind: "idea"; idea: IdeaInsight }
  | { kind: "gate"; gate: GateInsight }
  | { kind: "reasoning"; part: RubricPart; guessed: number; solved: number };

export interface Insights {
  sessions: number;
  teams: number;
  opened: number;
  accused: number;
  solved: number;
  caught: number;
  /** Named the right suspect without the right science. */
  guessed: number;
  shift: Shift | null;
  /** Average of each team's best accusation, 0 to 2 per part. */
  rubric: (Record<RubricPart, number> & { teams: number }) | null;
  ideas: IdeaInsight[];
  gates: GateInsight[];
  /** Oldest first. */
  timeline: SessionInsight[];
  classes: ClassInsight[];
  /** By name, the student to talk to first at the top. */
  students: StudentInsight[];
  next: NextStep[];
}

/** An idea seen in fewer teams than this ranks below the others: too little evidence. */
export const MIN_TEAMS = 3;
/** Share of teams from which an idea or a habit is worth class time. */
export const ACT_SHARE = 0.25;
const PARTS: RubricPart[] = ["clue", "concept", "conclusion"];

const round1 = (n: number) => Math.round(n * 10) / 10;
export const percent = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);

interface TeamPlay {
  played: PlayedSession;
  team: ReportTeam;
  log: EventRow[];
}

export function buildInsights({ played: all, events, accusations, bank }: InsightsInput): Insights {
  // A session nobody joined says nothing about anyone's thinking.
  const played = all.filter((p) => p.teams.length > 0).sort((a, b) => a.session.created_at.localeCompare(b.session.created_at));

  const logs = new Map<string, EventRow[]>();
  for (const e of events) {
    const log = logs.get(e.team_id);
    if (log) log.push(e);
    else logs.set(e.team_id, [e]);
  }

  const plays: TeamPlay[] = played.flatMap((p) => {
    const report = buildReport({
      session: p.session,
      content: p.caseRow.content,
      teams: p.teams,
      events: p.teams.flatMap((t) => logs.get(t.id) ?? []),
      accusations,
      checks: p.checks,
      bank,
    });
    return report.teams.map((team) => ({ played: p, team, log: logs.get(team.id) ?? [] }));
  });

  const ideas = ideaInsights(plays, bank);
  const offeredBy = new Map(played.map((p) => [p, offeredIdeas(p)]));
  const gates = gateInsights(plays);
  const rubric = rubricOf(plays);
  const solved = count(plays, (x) => x.team.solved);
  const guessed = count(plays, (x) => x.team.solved && !x.team.caught);

  const byClass = new Map<string, TeamPlay[]>();
  for (const x of plays) byClass.set(x.played.klass.id, [...(byClass.get(x.played.klass.id) ?? []), x]);

  return {
    sessions: played.length,
    teams: plays.length,
    opened: count(plays, (x) => x.team.cluesOpened > 0),
    accused: count(plays, (x) => x.team.accusations.length > 0),
    solved,
    caught: count(plays, (x) => x.team.caught),
    guessed,
    shift: shiftOf(plays),
    rubric,
    ideas,
    gates,
    timeline: played.map((p) => {
      const mine = plays.filter((x) => x.played === p);
      return {
        id: p.session.id,
        classId: p.klass.id,
        className: p.klass.name,
        caseTitle: p.caseRow.title,
        caseNumber: p.caseRow.number,
        createdAt: p.session.created_at,
        teams: mine.length,
        caught: count(mine, (x) => x.team.caught),
        wellbeing: count(mine, (x) => x.team.flags.wellbeing > 0),
      };
    }),
    classes: [...byClass.values()]
      .map((mine) => {
        const k = mine[0].played.klass;
        return {
          id: k.id,
          name: k.name,
          grade: k.grade,
          sessions: new Set(mine.map((x) => x.played.session.id)).size,
          teams: mine.length,
          caught: count(mine, (x) => x.team.caught),
          shift: shiftOf(mine),
          topIdea: ideaInsights(mine, bank).find((i) => i.open > 0)?.wrongIdea ?? null,
        };
      })
      .sort((a, b) => a.grade - b.grade || a.name.localeCompare(b.name)),
    students: studentInsights(plays.map((x) => ({ played: x.played, team: x.played.teams.find((t) => t.id === x.team.id)!, log: x.log, ideas: teamIdeas(x, offeredBy.get(x.played)!, bank) }))),
    next: nextSteps(ideas, gates, rubric, guessed, solved),
  };
}

const count = <T>(xs: T[], test: (x: T) => boolean) => xs.reduce((n, x) => n + (test(x) ? 1 : 0), 0);

function checkIdeas(log: EventRow[], phase: "pre" | "post"): string[] | null {
  for (const e of log) if (e.type === "check_answered" && e.payload.phase === phase) return e.payload.misconceptions;
  return null;
}

/**
 * Does a team still show an idea? The newest evidence wins:
 *   1. The last check, when its questions can reveal the idea.
 *   2. The accusation, when the case is built on the idea: caught or not.
 *   3. The warm up.
 * Null means there is no evidence either way.
 */
function stillShows(id: string, x: TeamPlay, offered: Set<string>): boolean | null {
  const post = checkIdeas(x.log, "post");
  if (post && offered.has(id)) return post.includes(id);
  if (x.played.caseRow.content.misconception.id === id && x.team.accusations.length) return !x.team.caught;
  const pre = checkIdeas(x.log, "pre");
  if (pre && offered.has(id)) return pre.includes(id);
  return null;
}

/** Wrong ideas that the checks of this session can reveal. */
function offeredIdeas(played: PlayedSession): Set<string> {
  const offered = new Set<string>();
  for (const c of played.checks) for (const q of c.questions) for (const o of [...q.answers, ...q.reasons]) if (o.misconception_id) offered.add(o.misconception_id);
  return offered;
}

/** Every idea one team has evidence about, and whether it still shows it. */
function teamIdeas(x: TeamPlay, offered: Set<string>, bank: Misconception[]): { wrongIdea: string; open: boolean }[] {
  return [...new Set([x.played.caseRow.content.misconception.id, ...offered])].flatMap((id) => {
    const wrongIdea = bank.find((m) => m.id === id)?.wrong_idea;
    const open = stillShows(id, x, offered);
    return wrongIdea && open !== null ? [{ wrongIdea, open }] : [];
  });
}

/** Enough evidence first, then the largest share still showing the idea. */
const byNeed = (a: { id: string; seen: number; open: number }, b: { id: string; seen: number; open: number }) =>
  Number(b.seen >= MIN_TEAMS) - Number(a.seen >= MIN_TEAMS) || b.open / b.seen - a.open / a.seen || b.open - a.open || a.id.localeCompare(b.id);

function ideaInsights(plays: TeamPlay[], bank: Misconception[]): IdeaInsight[] {
  const offeredBy = new Map<PlayedSession, Set<string>>();
  const ids = new Set<string>();
  for (const { played } of plays) {
    if (offeredBy.has(played)) continue;
    const offered = offeredIdeas(played);
    offeredBy.set(played, offered);
    ids.add(played.caseRow.content.misconception.id);
    for (const id of offered) ids.add(id);
  }

  const rows = [...ids].flatMap((id): IdeaInsight[] => {
    const m = bank.find((b) => b.id === id);
    if (!m) return [];
    const caseTeams = plays.filter((x) => x.played.caseRow.content.misconception.id === id);
    const paired = plays.flatMap((x) => {
      if (!offeredBy.get(x.played)!.has(id)) return [];
      const pre = checkIdeas(x.log, "pre");
      const post = checkIdeas(x.log, "post");
      return pre && post ? [{ before: pre.includes(id), after: post.includes(id) }] : [];
    });
    const evidence = plays.flatMap((x) => {
      const open = stillShows(id, x, offeredBy.get(x.played)!);
      return open === null ? [] : [{ klass: x.played.klass, open }];
    });
    if (evidence.length === 0) return [];
    const byClass = new Map<string, IdeaInsight["classes"][number]>();
    for (const { klass, open } of evidence) {
      const k = byClass.get(klass.id) ?? { id: klass.id, name: klass.name, seen: 0, open: 0 };
      byClass.set(klass.id, { ...k, seen: k.seen + 1, open: k.open + (open ? 1 : 0) });
    }
    return [
      {
        id,
        topicId: m.topic_id,
        wrongIdea: m.wrong_idea,
        correctIdea: m.correct_idea,
        why: m.why_students_believe_it,
        probe: m.probe_question,
        seen: evidence.length,
        open: count(evidence, (e) => e.open),
        inCase: caseTeams.length
          ? { teams: caseTeams.length, accused: count(caseTeams, (x) => x.team.accusations.length > 0), caught: count(caseTeams, (x) => x.team.caught) }
          : null,
        checks: paired.length ? { paired: paired.length, before: count(paired, (p) => p.before), after: count(paired, (p) => p.after) } : null,
        classes: [...byClass.values()].sort(byNeed),
      },
    ];
  });

  return rows.sort(byNeed);
}

function shiftOf(plays: TeamPlay[]): Shift | null {
  const paired = plays.flatMap((x) => {
    const full = (x.played.checks[0]?.questions.length ?? 0) * 2;
    const { pre, post } = x.team;
    return full && pre && post ? [{ before: (pre.answers + pre.reasons) / full, after: (post.answers + post.reasons) / full }] : [];
  });
  if (!paired.length) return null;
  const avg = (k: "before" | "after") => Math.round((paired.reduce((n, p) => n + p[k], 0) / paired.length) * 100);
  return { paired: paired.length, before: avg("before"), after: avg("after") };
}

function rubricOf(plays: TeamPlay[]): Insights["rubric"] {
  const best = plays.flatMap((x) => (x.team.best ? [x.team.best.scores] : []));
  if (!best.length) return null;
  const avg = (part: RubricPart) => round1(best.reduce((n, s) => n + s[part], 0) / best.length);
  return { clue: avg("clue"), concept: avg("concept"), conclusion: avg("conclusion"), teams: best.length };
}

/** Locked clue questions, hardest first: the lowest share of teams opening the clue on the first try. */
function gateInsights(plays: TeamPlay[]): GateInsight[] {
  const byGate = new Map<string, { play: TeamPlay; clueId: string; tries: number; opened: boolean; wrong: { at: string; answer: string }[] }[]>();
  for (const play of plays) {
    const mine = new Map<string, { tries: number; opened: boolean; wrong: { at: string; answer: string }[] }>();
    for (const e of play.log) {
      if (e.type !== "gate_attempted") continue;
      const g = mine.get(e.payload.clue_id) ?? { tries: 0, opened: false, wrong: [] };
      g.tries += 1;
      if (e.payload.verdict === "correct") g.opened = true;
      else g.wrong.push({ at: e.created_at, answer: e.payload.answer.trim() });
      mine.set(e.payload.clue_id, g);
    }
    for (const [clueId, g] of mine) {
      const key = `${play.played.caseRow.id}:${clueId}`;
      byGate.set(key, [...(byGate.get(key) ?? []), { play, clueId, ...g }]);
    }
  }

  return [...byGate.entries()]
    .flatMap(([key, teams]): GateInsight[] => {
      const { caseRow } = teams[0].play.played;
      const clue = caseRow.content.clues.find((c) => c.id === teams[0].clueId);
      if (!clue || clue.unlock.type !== "concept_gate") return [];
      const seen = new Set<string>();
      const wrongAnswers = teams
        .flatMap((t) => t.wrong)
        .sort((a, b) => b.at.localeCompare(a.at))
        .filter(({ answer }) => {
          const k = answer.toLowerCase();
          if (!answer || seen.has(k)) return false;
          seen.add(k);
          return true;
        })
        .slice(0, 3)
        .map((w) => w.answer);
      return [
        {
          key,
          misconceptionId: caseRow.content.misconception.id,
          topicId: caseRow.topic_id,
          caseTitle: caseRow.title,
          question: clue.unlock.question,
          acceptedIdea: clue.unlock.accepted_idea,
          tried: teams.length,
          opened: count(teams, (t) => t.opened),
          firstTry: count(teams, (t) => t.opened && t.tries === 1),
          avgTries: round1(teams.reduce((n, t) => n + t.tries, 0) / teams.length),
          wrongAnswers,
        },
      ];
    })
    .sort((a, b) => Number(b.tried >= MIN_TEAMS) - Number(a.tried >= MIN_TEAMS) || a.firstTry / a.tried - b.firstTry / b.tried || b.avgTries - a.avgTries || a.key.localeCompare(b.key));
}

/**
 * The next lesson, at most one step of each kind, in teaching order. Plain
 * rules, no AI, so a teacher can check why each one is there.
 */
function nextSteps(ideas: IdeaInsight[], gates: GateInsight[], rubric: Insights["rubric"], guessed: number, solved: number): NextStep[] {
  const steps: NextStep[] = [];
  const idea = ideas[0];
  if (idea && idea.open > 0 && idea.open / idea.seen >= ACT_SHARE) steps.push({ kind: "idea", idea });
  // One lesson, one topic: with an idea to teach, only a question from the same topic joins it.
  const gate = steps.length ? gates.find((g) => g.topicId === idea.topicId) : gates[0];
  if (gate && gate.tried >= MIN_TEAMS && gate.firstTry / gate.tried < 0.5) steps.push({ kind: "gate", gate });
  if (rubric && solved > 0 && guessed / solved >= ACT_SHARE) {
    // The weakest part of the reasoning. On a tie the earlier part wins: clue comes before concept.
    const part = PARTS.reduce((low, p) => (rubric[p] < rubric[low] ? p : low), PARTS[0]);
    steps.push({ kind: "reasoning", part, guessed, solved });
  }
  return steps;
}
