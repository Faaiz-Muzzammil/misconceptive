import "server-only";
import { randomUUID, randomInt } from "node:crypto";
import { getAi, type AiProvider } from "@/lib/ai";
import { screenStudentText } from "@/lib/ai/guard";
import { CALL_SETTINGS, type ModelRole } from "@/lib/ai/models";
import { toCaseReveal, toPublicCase } from "@/lib/case/redact";
import type { SuspectId } from "@/lib/case/schema";
import { ConflictError, getRepository, type Repository } from "@/lib/db";
import type { CaseRow, CheckAnswer, CheckRow, EventPayloads, EventRow, GameEventInput, Member, SessionRow, TeamRow } from "@/lib/domain";
import { deriveTeamState, type DerivedTeamState } from "./derive";
import { hintFor, MAX_HINTS } from "./hints";
import type { LiveStatus, PlayErrorCode, Stage, TeamView } from "./view-types";

/**
 * The game, server side. Every student action goes through here: it checks
 * the rules, calls the AI through the provider interface, writes events, and
 * returns a fresh redacted TeamView. Route handlers stay thin.
 */

export class GameError extends Error {
  constructor(
    readonly code: PlayErrorCode,
    message?: string,
  ) {
    super(message ?? code);
  }
}

export interface Deps {
  repo: Repository;
  ai: AiProvider;
  now: () => Date;
}

const defaultDeps = (): Deps => ({ repo: getRepository(), ai: getAi(), now: () => new Date() });

export const LIMITS = {
  questionChars: 200,
  gateChars: 300,
  conceptChars: 80,
  explanationChars: 600,
  reasonChars: 160,
  teamNameChars: 40,
  nicknameChars: 20,
} as const;

/* Codes ------------------------------------------------------------------- */

/** Same alphabet as class join codes: no I, O, 0 or 1. */
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const CODE_PATTERN = /^[A-HJ-NP-Z2-9]{6}$/;

export function makeCode(): string {
  return Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
}

export function cleanCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/* Timeouts ---------------------------------------------------------------- */

/** The model's own deadline plus a small margin for the network and the checks. */
const deadline = (role: ModelRole) => CALL_SETTINGS[role].timeoutMs + 2_000;

async function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      p,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new GameError("ai_unavailable", "The AI took too long.")), ms);
      }),
    ]);
  } catch (e) {
    if (e instanceof GameError) throw e;
    throw new GameError("ai_unavailable", e instanceof Error ? e.message : "AI error");
  } finally {
    clearTimeout(timer);
  }
}

/* Loading ----------------------------------------------------------------- */

interface Loaded {
  team: TeamRow;
  session: SessionRow;
  caseRow: CaseRow;
  checks: CheckRow[];
  events: EventRow[];
  state: DerivedTeamState;
}

async function load(teamId: string, deps: Deps): Promise<Loaded> {
  const team = await deps.repo.getTeam(teamId);
  if (!team) throw new GameError("not_joined");
  const session = await deps.repo.getSession(team.session_id);
  if (!session) throw new GameError("not_joined");
  const caseRow = await deps.repo.getCase(session.case_id);
  if (!caseRow) throw new GameError("server", "Case missing");
  const [events, checks] = await Promise.all([
    deps.repo.listEvents(team.id),
    session.settings.pre_post_check_on ? deps.repo.getChecks(caseRow.id) : Promise.resolve([]),
  ]);
  return { team, session, caseRow, checks, events, state: deriveTeamState(events, session.settings.max_accusations) };
}

function liveStatus(s: SessionRow): LiveStatus {
  if (s.status === "lobby" || s.status === "draft" || s.status === "ready") return "lobby";
  if (s.status === "paused") return "paused";
  if (s.status === "live") return "live";
  return "ended";
}

/** Solved, out of accusations, or ended by the teacher. */
function outcomeOf(l: Loaded): "solved" | "closed" | null {
  return l.state.outcome ?? (liveStatus(l.session) === "ended" ? "closed" : null);
}

function stageOf(l: Loaded): Stage {
  const checksOn = l.session.settings.pre_post_check_on && l.checks.length > 0;
  if (outcomeOf(l) === null) return checksOn && !l.state.checksDone.pre ? "pre_check" : "investigating";
  // The last check only makes sense for a team that took the warm up.
  return checksOn && l.state.checksDone.pre && !l.state.checksDone.post ? "post_check" : "done";
}

/**
 * The team's clock starts when both the team has joined and the teacher has
 * started the case, and stands still while the session is paused. The value
 * excludes the current pause; while paused, time left is `end - pausedAt`.
 */
function timerEndsAt(l: Loaded): Date | null {
  const minutes = l.session.settings.timer_minutes;
  if (!l.state.joinedAt || !minutes || !l.session.started_at) return null;
  const start = Math.max(new Date(l.state.joinedAt).getTime(), new Date(l.session.started_at).getTime());
  return new Date(start + minutes * 60_000 + (l.session.paused_ms ?? 0));
}

/* The view ---------------------------------------------------------------- */

/** The only shape a student device receives. Answer keys never leave here. */
export function buildView(l: Loaded): TeamView {
  const stage = stageOf(l);
  const s = l.session.settings;
  const checkPhase = stage === "pre_check" ? "pre" : stage === "post_check" ? "post" : null;
  const check = checkPhase ? l.checks.find((c) => c.phase === checkPhase) : undefined;
  const outcome = outcomeOf(l);

  return {
    version: l.events.length,
    session: {
      caseNumber: l.caseRow.number,
      status: liveStatus(l.session),
      timerEndsAt: timerEndsAt(l)?.toISOString() ?? null,
      pausedAt: l.session.status === "paused" ? l.session.paused_at : null,
      timerMinutes: s.timer_minutes,
      maxQuestions: s.max_questions,
      maxAccusations: s.max_accusations,
      hintsOn: s.hints_on,
    },
    team: { name: l.team.name, members: l.team.members, resumeCode: l.team.resume_code },
    case: toPublicCase(l.caseRow.content, l.state.unlockedClueIds),
    stage,
    outcome,
    questionsUsed: l.state.questionsUsed,
    questionsLeft: Math.max(0, s.max_questions - l.state.questionsUsed),
    chats: l.state.chats,
    gateAttempts: l.state.gateAttempts,
    gateAnswers: l.state.gateAnswers,
    hints: l.state.hints.map((h) => h.text),
    hintsLeft: s.hints_on ? Math.max(0, MAX_HINTS - l.state.hints.length) : 0,
    teacherHints: l.state.teacherHints,
    accusations: l.state.accusations,
    accusationsLeft: Math.max(0, s.max_accusations - l.state.accusations.length),
    check:
      check && checkPhase
        ? {
            phase: checkPhase,
            questions: check.questions.map((q) => ({
              id: q.id,
              prompt: q.prompt,
              answers: q.answers.map(({ id, text }) => ({ id, text })),
              reasons: q.reasons.map(({ id, text }) => ({ id, text })),
            })),
          }
        : null,
    reveal: outcome !== null ? toCaseReveal(l.caseRow.content) : null,
  };
}

export async function getTeamView(teamId: string, deps: Deps = defaultDeps()): Promise<TeamView> {
  return buildView(await load(teamId, deps));
}

async function append(l: Loaded, deps: Deps, events: GameEventInput[]): Promise<TeamView> {
  await deps.repo.appendEvents(l.team.id, events);
  return getTeamView(l.team.id, deps);
}

/* Guards ------------------------------------------------------------------ */

function assertInvestigating(l: Loaded, deps: Deps, opts: { clock: boolean }) {
  const status = liveStatus(l.session);
  if (status === "ended") throw new GameError("session_closed");
  const stage = stageOf(l);
  if (stage === "pre_check") throw new GameError("invalid", "Finish the warm up first.");
  if (stage !== "investigating") throw new GameError("case_over");
  if (status === "lobby") throw new GameError("not_started");
  if (status === "paused") throw new GameError("paused");
  const ends = timerEndsAt(l);
  if (opts.clock && ends && deps.now() > ends) throw new GameError("time_up");
}

function clean(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (!t) throw new GameError("invalid", "Empty message");
  if (t.length > max) throw new GameError("too_long");
  return t;
}

/**
 * Input screen (safety on every call). Blocked text is never stored and
 * never reaches the AI. A flag without the text goes to the event log so the
 * teacher can follow up, most of all on a wellbeing flag.
 */
async function screen(l: Loaded | null, deps: Deps, where: EventPayloads["input_flagged"]["where"], ...texts: string[]) {
  for (const t of texts) {
    const r = screenStudentText(t);
    if (r.ok) continue;
    if (l) await deps.repo.appendEvents(l.team.id, [{ type: "input_flagged", payload: { where, reason: r.reason } }]);
    throw new GameError(r.reason === "wellbeing" ? "wellbeing" : "blocked_input");
  }
}

/* Join -------------------------------------------------------------------- */

export interface JoinInput {
  code: string;
  teamName: string;
  members: Member[];
}

export async function joinTeam(input: JoinInput, deps: Deps = defaultDeps()): Promise<{ teamId: string; view: TeamView }> {
  const code = cleanCode(input.code);
  if (!CODE_PATTERN.test(code)) throw new GameError("bad_code");
  const found = await deps.repo.findActiveSessionByJoinCode(code);
  if (!found) throw new GameError("bad_code");

  const name = clean(input.teamName, LIMITS.teamNameChars);
  const members = input.members
    .map((m) => ({ nickname: m.nickname.replace(/\s+/g, " ").trim().slice(0, LIMITS.nicknameChars), role: m.role }))
    .filter((m) => m.nickname);
  await screen(null, deps, "question", name, ...members.map((m) => m.nickname));
  if (members.length < 1 || members.length > 3) throw new GameError("invalid", "A team has 1 to 3 members.");

  // Resume codes are random; retry on the rare clash, but not on a name clash.
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const team = await deps.repo.createTeam({ session_id: found.session.id, name, members, resume_code: makeCode() });
      await deps.repo.appendEvents(team.id, [{ type: "joined", payload: { members } }]);
      return { teamId: team.id, view: await getTeamView(team.id, deps) };
    } catch (e) {
      if (!(e instanceof ConflictError)) throw e;
      if (/name/i.test(e.message)) throw new GameError("name_taken");
    }
  }
  throw new GameError("server", "Could not make a resume code");
}

export async function rejoinTeam(resumeCode: string, deps: Deps = defaultDeps()): Promise<{ teamId: string; view: TeamView }> {
  const code = cleanCode(resumeCode);
  if (!CODE_PATTERN.test(code)) throw new GameError("bad_resume_code");
  const team = await deps.repo.getTeamByResumeCode(code);
  if (!team) throw new GameError("bad_resume_code");
  const session = await deps.repo.getSession(team.session_id);
  if (!session || session.status === "ended" || session.status === "report_ready") throw new GameError("session_closed");
  return { teamId: team.id, view: await getTeamView(team.id, deps) };
}

/* Checks ------------------------------------------------------------------ */

export async function submitCheck(
  teamId: string,
  phase: "pre" | "post",
  answers: CheckAnswer[],
  deps: Deps = defaultDeps(),
): Promise<TeamView> {
  const l = await load(teamId, deps);
  const stage = stageOf(l);
  if (stage !== `${phase}_check`) throw new GameError("invalid", "No check is due.");
  const check = l.checks.find((c) => c.phase === phase);
  if (!check) throw new GameError("invalid");

  let correctAnswers = 0;
  let correctReasons = 0;
  const signalled = new Set<string>();
  for (const q of check.questions) {
    const a = answers.find((x) => x.question_id === q.id);
    const ans = q.answers.find((o) => o.id === a?.answer_id);
    const rea = q.reasons.find((o) => o.id === a?.reason_id);
    if (!ans || !rea) throw new GameError("invalid", "Answer every question.");
    if (ans.correct) correctAnswers++;
    if (rea.correct) correctReasons++;
    for (const o of [ans, rea]) if (o.misconception_id) signalled.add(o.misconception_id);
  }

  // One device per team: the team answers together, recorded as "team".
  await deps.repo.saveCheckAnswers({ team_id: teamId, check_id: check.id, member_nickname: "team", answers }).catch((e) => {
    if (e instanceof ConflictError) throw new GameError("invalid", "Already answered.");
    throw e;
  });
  return append(l, deps, [
    {
      type: "check_answered",
      payload: { phase, answers, correct_answers: correctAnswers, correct_reasons: correctReasons, misconceptions: [...signalled] },
    },
  ]);
}

/* Ask a suspect ----------------------------------------------------------- */

export async function askSuspect(teamId: string, suspectId: SuspectId, question: string, deps: Deps = defaultDeps()) {
  const l = await load(teamId, deps);
  assertInvestigating(l, deps, { clock: true });
  if (l.state.questionsUsed >= l.session.settings.max_questions) throw new GameError("question_cap");
  const text = clean(question, LIMITS.questionChars);
  await screen(l, deps, "question", text);

  // The AI runs before anything is written: a failed call costs no question.
  const reply = await withTimeout(
    deps.ai.suspectReply({
      caseContent: l.caseRow.content,
      suspectId,
      question: text,
      history: l.state.chats[suspectId].map((c) => ({ from: c.from, text: c.text })),
      unlockedClueIds: l.state.unlockedClueIds,
    }),
    deadline("suspectChat"),
  );

  const view = await append(l, deps, [
    { type: "question_asked", payload: { suspect_id: suspectId, text } },
    { type: "suspect_replied", payload: { suspect_id: suspectId, text: reply.text, cracked: reply.cracked, deflected: reply.deflected } },
  ]);
  return { view, reply: { text: reply.text, cracked: reply.cracked } };
}

/* Concept gates ----------------------------------------------------------- */

export async function attemptGate(teamId: string, clueId: string, answer: string, deps: Deps = defaultDeps()) {
  const l = await load(teamId, deps);
  assertInvestigating(l, deps, { clock: true });
  const clue = l.caseRow.content.clues.find((c) => c.id === clueId);
  if (!clue || clue.unlock.type !== "concept_gate") throw new GameError("invalid", "No such locked clue.");
  if (l.state.unlockedClueIds.includes(clueId)) throw new GameError("already_open");
  const text = clean(answer, LIMITS.gateChars);
  await screen(l, deps, "gate", text);

  const result = await withTimeout(deps.ai.checkGate({ caseContent: l.caseRow.content, clueId, answer: text }), deadline("gateCheck"));
  const events: GameEventInput[] = [{ type: "gate_attempted", payload: { clue_id: clueId, answer: text, verdict: result.verdict } }];
  if (result.verdict === "correct") events.push({ type: "clue_unlocked", payload: { clue_id: clueId } });

  const view = await append(l, deps, events);
  return { view, verdict: result.verdict, nudge: result.verdict === "correct" ? null : (result.nudge ?? null) };
}

/* Hints ------------------------------------------------------------------- */

export async function takeHint(teamId: string, deps: Deps = defaultDeps()) {
  const l = await load(teamId, deps);
  assertInvestigating(l, deps, { clock: false });
  if (!l.session.settings.hints_on || l.state.hints.length >= MAX_HINTS) throw new GameError("no_hints");
  const level = l.state.hints.length + 1;
  const text = hintFor(l.caseRow.content, level, l.state.unlockedClueIds);
  const view = await append(l, deps, [{ type: "hint_used", payload: { level, text } }]);
  return { view, hint: text };
}

/* Accusation -------------------------------------------------------------- */

export interface AccuseInput {
  suspectId: SuspectId;
  citedClueIds: string[];
  conceptNamed: string;
  explanation: string;
  pasted: boolean;
  votes: { nickname: string; suspectId: SuspectId; reason: string }[];
}

export async function accuse(teamId: string, input: AccuseInput, deps: Deps = defaultDeps()) {
  const l = await load(teamId, deps);
  assertInvestigating(l, deps, { clock: false });
  if (l.state.accusations.length >= l.session.settings.max_accusations) throw new GameError("no_accusations");

  const openIds = toPublicCase(l.caseRow.content, l.state.unlockedClueIds)
    .clues.filter((c) => c.state === "open")
    .map((c) => c.id);
  const cited = [...new Set(input.citedClueIds)];
  if (cited.length < 1 || cited.length > 3 || cited.some((id) => !openIds.includes(id))) {
    throw new GameError("invalid", "Cite one to three open clues.");
  }
  const concept = clean(input.conceptNamed, LIMITS.conceptChars);
  const explanation = clean(input.explanation, LIMITS.explanationChars);
  const votes = input.votes.slice(0, 3).map((v) => ({
    nickname: v.nickname.slice(0, LIMITS.nicknameChars),
    suspectId: v.suspectId,
    reason: v.reason.replace(/\s+/g, " ").trim().slice(0, LIMITS.reasonChars),
  }));
  await screen(l, deps, "accusation", concept, explanation, ...votes.map((v) => v.reason).filter(Boolean));

  const grade = await withTimeout(
    deps.ai.gradeAccusation({
      caseContent: l.caseRow.content,
      suspectId: input.suspectId,
      citedClueIds: cited,
      conceptNamed: concept,
      explanation,
      individualAnswers: votes.map((v) => `${v.nickname} chose ${v.suspectId}${v.reason ? `: ${v.reason}` : ""}`),
    }),
    deadline("reasoningGrader"),
  );
  const correct = input.suspectId === l.caseRow.content.solution.culprit_id;
  const id = randomUUID();

  await deps.repo.createAccusation({
    id,
    team_id: teamId,
    suspect_id: input.suspectId,
    cited_clue_ids: cited,
    concept_named: concept,
    explanation,
    scores: grade.scores,
    feedback: { student: grade.student_feedback, teacher: grade.teacher_feedback },
    misconception_caught: grade.misconception_caught,
  });

  const view = await append(l, deps, [
    ...votes.map(
      (v): GameEventInput => ({
        type: "individual_answer",
        payload: { accusation_id: id, nickname: v.nickname, suspect_id: v.suspectId, reason: v.reason },
      }),
    ),
    {
      type: "accusation",
      payload: { accusation_id: id, suspect_id: input.suspectId, cited_clue_ids: cited, concept_named: concept, explanation, pasted: input.pasted },
    },
    {
      type: "graded",
      payload: {
        accusation_id: id,
        correct,
        scores: grade.scores,
        misconception_caught: grade.misconception_caught,
        student_feedback: grade.student_feedback,
        teacher_feedback: grade.teacher_feedback,
      },
    },
  ]);
  return { view, accusationId: id };
}

