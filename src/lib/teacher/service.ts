import "server-only";
import { createHash, randomInt } from "node:crypto";
import { getAi, type AiProvider } from "@/lib/ai";
import { AiOutputError } from "@/lib/ai/errors";
import { MockUnavailableError } from "@/lib/ai/mock";
import type { CasePart } from "@/lib/ai/provider";
import { generateAuditedCase } from "@/lib/case/generate";
import type { Case, SettingHint } from "@/lib/case/schema";
import { validateCase } from "@/lib/case/validate";
import { ConflictError, getRepository, type Repository } from "@/lib/db";
import type { AuditReport, CaseRow, ClassRow, Grade, SessionRow, SessionSettings, TeacherOverride } from "@/lib/domain";
import { deriveTeamState } from "@/lib/game/derive";
import { CODE_PATTERN, makeCode } from "@/lib/game/engine";
import { hintFor } from "@/lib/game/hints";
import { buildInsights, type Insights } from "./insights";
import { buildReport, reportCsv, type ReportData } from "./report";
import type { CaseSummary, ClassSummary, DashboardData, DraftCase, LiveSnapshot, LiveTeam, TeacherErrorCode, TeamPhase } from "./types";

/**
 * The teacher side, server only. Every function takes the signed in
 * teacher's id and checks ownership before it reads or writes anything, so a
 * teacher can never see or change another teacher's classes, sessions or
 * draft cases. Missing and not yours look the same ("not_found").
 */

export class TeacherError extends Error {
  constructor(
    readonly code: TeacherErrorCode,
    message?: string,
  ) {
    super(message ?? code);
  }
}

export interface TeacherDeps {
  repo: Repository;
  ai: AiProvider;
  now: () => Date;
}

const defaults = (): TeacherDeps => ({ repo: getRepository(), ai: getAi(), now: () => new Date() });

const ACTIVE = ["lobby", "live", "paused"] as const;
const isActive = (s: SessionRow) => (ACTIVE as readonly string[]).includes(s.status);

/** A team with no new event for this long, while live, may need help. */
export const STUCK_IDLE_MS = 4 * 60_000;
/** Wrong or partial gate answers on one clue before a team counts as stuck there. */
export const STUCK_GATE_TRIES = 3;
export const HINT_MAX_CHARS = 200;

export const DEFAULT_SETTINGS: SessionSettings = {
  timer_minutes: 25,
  max_questions: 12,
  max_accusations: 2,
  hints_on: true,
  pre_post_check_on: true,
};

/* Ownership ------------------------------------------------------------------ */

async function ownClass(teacherId: string, classId: string, repo: Repository): Promise<ClassRow> {
  const k = await repo.getClass(classId);
  if (!k || k.teacher_id !== teacherId) throw new TeacherError("not_found");
  return k;
}

async function ownSession(teacherId: string, sessionId: string, repo: Repository) {
  const session = await repo.getSession(sessionId);
  if (!session) throw new TeacherError("not_found");
  const klass = await ownClass(teacherId, session.class_id, repo);
  return { session, klass };
}

/** Library cases are readable by every teacher; others only by their author. */
async function readableCase(teacherId: string, caseId: string, repo: Repository): Promise<CaseRow> {
  const c = await repo.getCase(caseId);
  if (!c) throw new TeacherError("not_found");
  if (!(c.is_library && c.status === "published") && c.created_by !== teacherId) throw new TeacherError("not_found");
  return c;
}

async function ownCase(teacherId: string, caseId: string, repo: Repository): Promise<CaseRow> {
  const c = await repo.getCase(caseId);
  if (!c || c.created_by !== teacherId) throw new TeacherError("not_found");
  return c;
}

/* Dashboard and classes -------------------------------------------------------- */

export async function getDashboard(teacherId: string, deps: TeacherDeps = defaults()): Promise<DashboardData> {
  const { repo } = deps;
  const [teacher, classes] = await Promise.all([repo.getTeacher(teacherId), repo.listClasses(teacherId)]);
  const sessions = await repo.listSessions(classes.map((k) => k.id));
  const cases = new Map<string, CaseRow | null>();
  for (const id of new Set(sessions.map((s) => s.case_id))) cases.set(id, await repo.getCase(id));
  const recent = sessions.slice(0, 12);
  const teamCounts = await Promise.all(recent.map((s) => repo.listTeams(s.id).then((t) => t.length)));

  return {
    teacherName: teacher?.name ?? "",
    classes: classes.map((k) => {
      const active = sessions.find((s) => s.class_id === k.id && isActive(s));
      return { ...k, activeSessionId: active?.id ?? null, activeStatus: active?.status ?? null };
    }),
    sessions: recent.map((s, i) => {
      const c = cases.get(s.case_id);
      return {
        id: s.id,
        status: s.status,
        classId: s.class_id,
        className: classes.find((k) => k.id === s.class_id)?.name ?? "",
        caseId: s.case_id,
        caseTitle: c?.title ?? "",
        caseNumber: c?.number ?? 0,
        createdAt: s.created_at,
        teamCount: teamCounts[i],
      };
    }),
  };
}

export async function createClass(teacherId: string, input: { name: string; grade: Grade }, deps: TeacherDeps = defaults()): Promise<ClassRow> {
  const name = input.name.replace(/\s+/g, " ").trim();
  if (!name || name.length > 80 || ![6, 7, 8].includes(input.grade)) throw new TeacherError("invalid");
  for (let i = 0; i < 6; i++) {
    try {
      return await deps.repo.createClass({ teacher_id: teacherId, name, grade: input.grade, join_code: makeCode() });
    } catch (e) {
      if (!(e instanceof ConflictError)) throw e;
    }
  }
  throw new TeacherError("server", "Could not find a free join code");
}

/* Running a session ------------------------------------------------------------- */

export function cleanSettings(s: Partial<SessionSettings>): SessionSettings {
  const int = (v: unknown, lo: number, hi: number, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d);
  return {
    timer_minutes: int(s.timer_minutes, 0, 90, DEFAULT_SETTINGS.timer_minutes),
    max_questions: int(s.max_questions, 3, 30, DEFAULT_SETTINGS.max_questions),
    max_accusations: int(s.max_accusations, 1, 3, DEFAULT_SETTINGS.max_accusations),
    hints_on: typeof s.hints_on === "boolean" ? s.hints_on : DEFAULT_SETTINGS.hints_on,
    pre_post_check_on: typeof s.pre_post_check_on === "boolean" ? s.pre_post_check_on : DEFAULT_SETTINGS.pre_post_check_on,
  };
}

/** Opens a lobby: students can join with the class code, read the case and take the warm up. */
export async function startSession(
  teacherId: string,
  input: { classId: string; caseId: string; settings: Partial<SessionSettings> },
  deps: TeacherDeps = defaults(),
): Promise<SessionRow> {
  const { repo } = deps;
  await ownClass(teacherId, input.classId, repo);
  const c = await readableCase(teacherId, input.caseId, repo);
  if (c.status !== "published") throw new TeacherError("not_published");
  try {
    return await repo.createSession({ class_id: input.classId, case_id: c.id, status: "lobby", settings: cleanSettings(input.settings) });
  } catch (e) {
    if (e instanceof ConflictError) throw new TeacherError("class_busy");
    throw e;
  }
}

export type SessionAction = "start" | "pause" | "resume" | "end";

/** The session machine's moves (brief section 8): lobby → live ⇄ paused → ended → report_ready. */
export async function controlSession(teacherId: string, sessionId: string, action: SessionAction, deps: TeacherDeps = defaults()): Promise<SessionRow> {
  const { repo, now } = deps;
  const { session: s } = await ownSession(teacherId, sessionId, repo);
  const at = now();
  const pausedFor = s.paused_at ? Math.max(0, at.getTime() - new Date(s.paused_at).getTime()) : 0;

  let next: SessionRow;
  if (action === "start" && s.status === "lobby") {
    next = await repo.updateSession(s.id, { status: "live", started_at: at.toISOString() });
  } else if (action === "pause" && s.status === "live") {
    next = await repo.updateSession(s.id, { status: "paused", paused_at: at.toISOString() });
  } else if (action === "resume" && s.status === "paused") {
    next = await repo.updateSession(s.id, { status: "live", paused_at: null, paused_ms: s.paused_ms + pausedFor });
  } else if (action === "end" && isActive(s)) {
    next = await repo.updateSession(s.id, { status: "ended", ended_at: at.toISOString(), paused_at: null, paused_ms: s.paused_ms + pausedFor });
  } else {
    throw new TeacherError("invalid", `Cannot ${action} a session that is ${s.status}`);
  }
  return next;
}

/** Sends one hint to every team in the session. Free for teams. */
export async function pushHint(teacherId: string, sessionId: string, text: string, deps: TeacherDeps = defaults()): Promise<number> {
  const { repo } = deps;
  const { session } = await ownSession(teacherId, sessionId, repo);
  if (!isActive(session)) throw new TeacherError("invalid", "The session is not running.");
  const hint = text.replace(/\s+/g, " ").trim();
  if (!hint || hint.length > HINT_MAX_CHARS) throw new TeacherError("invalid");
  const teams = await repo.listTeams(session.id);
  for (const t of teams) await repo.appendEvents(t.id, [{ type: "teacher_hint", payload: { text: hint } }]);
  return teams.length;
}

/** Ready made hints the teacher can push: the same ladder teams climb, written for the whole class. */
export async function suggestedHints(teacherId: string, sessionId: string, deps: TeacherDeps = defaults()): Promise<string[]> {
  const { session } = await ownSession(teacherId, sessionId, deps.repo);
  const c = await deps.repo.getCase(session.case_id);
  if (!c) return [];
  return [1, 2, 3].map((level) => hintFor(c.content, level, []));
}

/* The live view --------------------------------------------------------------- */

export async function getLiveSnapshot(teacherId: string, sessionId: string, deps: TeacherDeps = defaults()): Promise<LiveSnapshot> {
  const { repo, now } = deps;
  const { session, klass } = await ownSession(teacherId, sessionId, repo);
  const c = await repo.getCase(session.case_id);
  if (!c) throw new TeacherError("not_found");
  const [teams, checks] = await Promise.all([repo.listTeams(session.id), session.settings.pre_post_check_on ? repo.getChecks(c.id) : Promise.resolve([])]);
  const events = await repo.listEventsForTeams(teams.map((t) => t.id));
  const gated = new Set(c.content.clues.filter((cl) => cl.unlock.type === "concept_gate").map((cl) => cl.id));
  const checksOn = session.settings.pre_post_check_on && checks.length > 0;
  const at = now().getTime();

  const liveTeams: LiveTeam[] = teams.map((team) => {
    const log = events.filter((e) => e.team_id === team.id);
    const st = deriveTeamState(log, session.settings.max_accusations);
    const last = log.at(-1)?.created_at ?? team.created_at;
    const progress = st.questionsUsed + Object.keys(st.gateAttempts).length + st.hints.length + st.accusations.length;

    let phase: TeamPhase;
    if (st.outcome === "solved") phase = checksOn && st.checksDone.pre && !st.checksDone.post ? "last_check" : "solved";
    else if (st.outcome === "closed") phase = checksOn && st.checksDone.pre && !st.checksDone.post ? "last_check" : "out_of_tries";
    else if (checksOn && !st.checksDone.pre) phase = "warm_up";
    else phase = progress === 0 ? "reading" : "investigating";
    if (session.status === "ended" || session.status === "report_ready") phase = st.outcome === "solved" ? "solved" : "finished";

    // Stuck only means something while the clock runs and the team is still on the case.
    let stuck: LiveTeam["stuck"] = null;
    if (session.status === "live" && (phase === "investigating" || phase === "reading")) {
      const gateStuck = [...gated].some((id) => !st.unlockedClueIds.includes(id) && (st.gateAttempts[id] ?? 0) >= STUCK_GATE_TRIES);
      if (gateStuck) stuck = "gate";
      else if (st.questionsUsed >= session.settings.max_questions && st.accusations.length === 0) stuck = "no_questions";
      else if (at - new Date(last).getTime() > STUCK_IDLE_MS) stuck = "idle";
    }

    const flags = log.filter((e) => e.type === "input_flagged");
    return {
      id: team.id,
      name: team.name,
      members: team.members.map((m) => m.nickname),
      phase,
      questionsUsed: st.questionsUsed,
      cluesOpened: st.unlockedClueIds.filter((id) => gated.has(id)).length,
      hintsUsed: st.hints.length,
      accusations: st.accusations.length,
      caught: st.accusations.some((a) => a.misconception_caught),
      lastActivityAt: last,
      stuck,
      flags: {
        wellbeing: flags.filter((f) => f.type === "input_flagged" && f.payload.reason === "wellbeing").length,
        blocked: flags.filter((f) => f.type === "input_flagged" && f.payload.reason !== "wellbeing").length,
      },
    };
  });

  const teacherHints = [...new Set(events.flatMap((e) => (e.type === "teacher_hint" ? [e.payload.text] : [])))];

  return {
    session: {
      id: session.id,
      status: session.status,
      settings: session.settings,
      startedAt: session.started_at,
      pausedAt: session.paused_at,
      timerEndsAt:
        session.started_at && session.settings.timer_minutes > 0
          ? new Date(new Date(session.started_at).getTime() + session.settings.timer_minutes * 60_000 + session.paused_ms).toISOString()
          : null,
      hasReport: Boolean(session.report),
    },
    klass: { id: klass.id, name: klass.name, grade: klass.grade, joinCode: klass.join_code },
    caseInfo: { id: c.id, number: c.number, title: c.title, concept: c.content.concept.name, gatedClues: gated.size },
    teams: liveTeams,
    teacherHints,
    now: now().toISOString(),
  };
}

/* The report ------------------------------------------------------------------ */

export interface ReportPage {
  session: SessionRow;
  klass: ClassRow;
  caseRow: CaseRow;
  data: ReportData;
}

export async function getReport(teacherId: string, sessionId: string, deps: TeacherDeps = defaults()): Promise<ReportPage> {
  const { repo } = deps;
  const { session, klass } = await ownSession(teacherId, sessionId, repo);
  const caseRow = await repo.getCase(session.case_id);
  if (!caseRow) throw new TeacherError("not_found");
  const teams = await repo.listTeams(session.id);
  const ids = teams.map((t) => t.id);
  const [events, accusations, checks, bank] = await Promise.all([
    repo.listEventsForTeams(ids),
    repo.listAccusations(ids),
    repo.getChecks(caseRow.id),
    repo.listMisconceptions(),
  ]);
  const data = buildReport({ session, content: caseRow.content, teams, events, accusations, checks: session.settings.pre_post_check_on ? checks : [], bank });
  return { session, klass, caseRow, data };
}

export async function getReportCsv(teacherId: string, sessionId: string, deps: TeacherDeps = defaults()) {
  const r = await getReport(teacherId, sessionId, deps);
  return { csv: reportCsv(r.data), filename: `${r.caseRow.slug}-${r.klass.join_code}-${r.session.created_at.slice(0, 10)}.csv` };
}

/** Asks the report writer for the summary and marks the session report ready. Safe to call again. */
export async function writeSessionReport(teacherId: string, sessionId: string, deps: TeacherDeps = defaults()): Promise<SessionRow> {
  const r = await getReport(teacherId, sessionId, deps);
  if (r.session.status !== "ended" && r.session.status !== "report_ready") throw new TeacherError("invalid", "End the session first.");
  const misconception = await deps.repo.getMisconception(r.caseRow.misconception_id);
  if (!misconception) throw new TeacherError("server");
  let summary;
  try {
    summary = await deps.ai.writeReport({
      caseTitle: r.caseRow.title,
      misconception,
      teams: r.data.teams.map((t) => ({
        name: t.name,
        solved: t.solved,
        misconception_caught: t.caught,
        scores: t.best?.scores ?? null,
        questions_used: t.questionsUsed,
        hints_used: t.hintsUsed,
      })),
    });
  } catch (e) {
    console.warn("[teacher] report writer failed", e instanceof Error ? e.message : e);
    throw new TeacherError("ai_unavailable");
  }
  return deps.repo.updateSession(sessionId, { status: "report_ready", report: { ...summary, generated_at: deps.now().toISOString() } });
}

/** A teacher's correction of one AI grade. Pass null to go back to the AI grade. */
export async function overrideGrade(
  teacherId: string,
  sessionId: string,
  accusationId: string,
  override: Omit<TeacherOverride, "at"> | null,
  deps: TeacherDeps = defaults(),
) {
  const { repo } = deps;
  const { session } = await ownSession(teacherId, sessionId, repo);
  const teams = await repo.listTeams(session.id);
  const accs = await repo.listAccusations(teams.map((t) => t.id));
  if (!accs.some((a) => a.id === accusationId)) throw new TeacherError("not_found");
  if (override) {
    const ok = [override.scores.clue, override.scores.concept, override.scores.conclusion].every((n) => n === 0 || n === 1 || n === 2);
    if (!ok) throw new TeacherError("invalid");
  }
  return repo.setTeacherOverride(accusationId, override ? { ...override, note: override.note.trim().slice(0, 200), at: deps.now().toISOString() } : null);
}

/* Insights: many sessions at once ------------------------------------------------ */

export const PERIODS = [30, 90, 365] as const;
export type Period = (typeof PERIODS)[number];
export const DEFAULT_PERIOD: Period = 90;

export interface InsightsPage {
  data: Insights;
  /** Set when the page is about one class. */
  klass: ClassSummary | null;
  classes: { id: string; name: string }[];
  topics: { id: string; concept: string }[];
  filter: { topicId: string | null; days: Period };
  /** Sessions still in the lobby, live or paused. They count once they end. */
  running: number;
  /** For the first next step: a published case on that idea these classes have not played yet. */
  freshCase: { id: string; title: string } | null;
}

/** Finished sessions only: a half played case would look like a class that missed the idea. */
export async function getInsights(
  teacherId: string,
  input: { classId?: string; topicId?: string; days?: number } = {},
  deps: TeacherDeps = defaults(),
): Promise<InsightsPage> {
  const { repo, now } = deps;
  const one = input.classId ? await ownClass(teacherId, input.classId, repo) : null;
  const [mine, topics, bank, library] = await Promise.all([repo.listClasses(teacherId), repo.listTopics(), repo.listMisconceptions(), repo.listCasesForTeacher(teacherId)]);
  const scope = one ? [one] : mine;
  const sessions = await repo.listSessions(scope.map((k) => k.id));

  const days = PERIODS.find((d) => d === input.days) ?? DEFAULT_PERIOD;
  const topicId = topics.some((t) => t.id === input.topicId) ? input.topicId! : null;
  const since = now().getTime() - days * 86_400_000;
  const recent = sessions.filter((s) => (s.status === "ended" || s.status === "report_ready") && new Date(s.created_at).getTime() >= since);

  const cases = new Map<string, CaseRow>();
  await Promise.all(
    [...new Set(recent.map((s) => s.case_id))].map(async (id) => {
      const c = library.find((x) => x.id === id) ?? (await repo.getCase(id));
      if (c) cases.set(id, c);
    }),
  );
  const chosen = recent.filter((s) => cases.has(s.case_id) && (!topicId || cases.get(s.case_id)!.topic_id === topicId));

  const checkCases = [...new Set(chosen.filter((s) => s.settings.pre_post_check_on).map((s) => s.case_id))];
  const [teams, checkRows] = await Promise.all([repo.listTeamsForSessions(chosen.map((s) => s.id)), Promise.all(checkCases.map((id) => repo.getChecks(id)))]);
  const checks = new Map(checkCases.map((id, i) => [id, checkRows[i]]));
  const teamIds = teams.map((t) => t.id);
  const [events, accusations] = await Promise.all([repo.listEventsForTeams(teamIds), repo.listAccusations(teamIds)]);

  const data = buildInsights({
    played: chosen.map((session) => ({
      session,
      klass: scope.find((k) => k.id === session.class_id)!,
      caseRow: cases.get(session.case_id)!,
      teams: teams.filter((t) => t.session_id === session.id),
      checks: session.settings.pre_post_check_on ? (checks.get(session.case_id) ?? []) : [],
    })),
    events,
    accusations,
    bank,
  });

  // A class that has played a case knows who did it, so only offer cases nobody here has opened.
  const playedCases = new Set(sessions.map((s) => s.case_id));
  const first = data.next.find((n) => n.kind === "idea");
  const fresh = first ? library.find((c) => c.status === "published" && c.misconception_id === first.idea.id && !playedCases.has(c.id)) : undefined;
  const active = one ? sessions.find(isActive) : undefined;

  return {
    data,
    klass: one ? { ...one, activeSessionId: active?.id ?? null, activeStatus: active?.status ?? null } : null,
    classes: mine.map((k) => ({ id: k.id, name: k.name })),
    topics: topics.map((t) => ({ id: t.id, concept: t.concept })),
    filter: { topicId, days },
    running: sessions.filter(isActive).length,
    freshCase: fresh ? { id: fresh.id, title: fresh.title } : null,
  };
}

/* Cases: library and builder ----------------------------------------------------- */

export async function listCases(teacherId: string, deps: TeacherDeps = defaults()): Promise<CaseSummary[]> {
  const { repo } = deps;
  const [cases, topics, bank] = await Promise.all([repo.listCasesForTeacher(teacherId), repo.listTopics(), repo.listMisconceptions()]);
  return cases
    .filter((c) => c.status !== "archived")
    .map((c) => {
      const topic = topics.find((t) => t.id === c.topic_id);
      return {
        id: c.id,
        number: c.number,
        title: c.title,
        hook: c.hook,
        topicId: c.topic_id,
        topicConcept: topic?.concept ?? c.topic_id,
        grade: topic?.grade ?? 7,
        misconceptionId: c.misconception_id,
        wrongIdea: bank.find((m) => m.id === c.misconception_id)?.wrong_idea ?? "",
        language: c.language,
        status: c.status,
        isLibrary: c.is_library,
        mine: c.created_by === teacherId,
        auditPassed: c.audit_report ? c.audit_report.passed : null,
      };
    });
}

/** Stable hash of case content, so publishing can tell whether the audit ran on what is there now. */
export function contentHash(c: Case): string {
  const stable = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(stable)
      : v && typeof v === "object"
        ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, stable(x)]))
        : v;
  return createHash("sha256").update(JSON.stringify(stable(c))).digest("hex");
}

function toDraft(row: CaseRow, bank: Awaited<ReturnType<Repository["listMisconceptions"]>>): DraftCase {
  const v = validateCase(row.content, bank);
  return {
    id: row.id,
    number: row.number,
    status: row.status,
    content: row.content,
    audit: row.audit_report,
    auditFresh: Boolean(row.audit_report?.content_hash && row.audit_report.content_hash === contentHash(row.content)),
    validation: { ok: v.ok, errors: v.errors, warnings: v.warnings },
  };
}

export async function getCaseForTeacher(teacherId: string, caseId: string, deps: TeacherDeps = defaults()) {
  const row = await readableCase(teacherId, caseId, deps.repo);
  return { row, draft: toDraft(row, await deps.repo.listMisconceptions()), mine: row.created_by === teacherId };
}

function slugFor(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(" ")
    .slice(0, 6)
    .join("-");
  const tail = Array.from({ length: 4 }, () => "abcdefghjkmnpqrstuvwxyz23456789"[randomInt(31)]).join("");
  return `${base || "case"}-${tail}`;
}

export type GenerateResult = { ok: true; caseId: string; audit: AuditReport } | { ok: false; caseId: string | null; audit: AuditReport };

/**
 * Generate → validate → audit, with up to two retries (src/lib/case/generate).
 * A case that passed validation is saved as a draft even if its audit failed,
 * so the teacher can see what failed, fix it and audit again.
 */
export async function generateDraft(
  teacherId: string,
  input: { misconceptionId: string; grade: Grade; setting: SettingHint },
  deps: TeacherDeps = defaults(),
): Promise<GenerateResult> {
  const { repo, ai } = deps;
  const misconception = await repo.getMisconception(input.misconceptionId);
  if (!misconception) throw new TeacherError("invalid");
  const topic = (await repo.listTopics()).find((t) => t.id === misconception.topic_id);
  if (!topic) throw new TeacherError("invalid");
  const bank = await repo.listMisconceptions();

  let out;
  try {
    out = await generateAuditedCase({ topic, misconception, grade: input.grade, language: "en", setting: input.setting }, { ai, bank, now: deps.now });
  } catch (e) {
    if (e instanceof MockUnavailableError) throw new TeacherError("ai_limit");
    if (e instanceof AiOutputError || e instanceof Error) {
      console.warn("[teacher] generation failed", e.message);
      throw new TeacherError("ai_unavailable");
    }
    throw e;
  }
  if (!out.content) return { ok: false, caseId: null, audit: out.audit_report };

  const audit: AuditReport = { ...out.audit_report, content_hash: contentHash(out.content) };
  const row = await repo.createCase({
    slug: slugFor(out.content.title),
    topic_id: topic.id,
    misconception_id: misconception.id,
    title: out.content.title,
    hook: out.content.hook,
    language: out.content.language,
    status: "draft",
    is_library: false,
    created_by: teacherId,
    content: out.content,
    audit_report: audit,
  });
  return out.ok ? { ok: true, caseId: row.id, audit } : { ok: false, caseId: row.id, audit };
}

/** Saves a teacher's edit. Invalid content is not saved; the errors come back instead. */
export async function saveDraft(teacherId: string, caseId: string, content: unknown, deps: TeacherDeps = defaults()): Promise<DraftCase> {
  const { repo } = deps;
  const row = await ownCase(teacherId, caseId, repo);
  if (row.status !== "draft") throw new TeacherError("invalid", "Only drafts can be edited.");
  const bank = await repo.listMisconceptions();
  const v = validateCase(content, bank);
  if (!v.ok || !v.data) {
    return { ...toDraft(row, bank), validation: { ok: false, errors: v.errors, warnings: v.warnings } };
  }
  if (v.data.misconception.id !== row.misconception_id) throw new TeacherError("invalid", "The misconception cannot change.");
  const saved = await repo.updateCase(caseId, { content: v.data, title: v.data.title, hook: v.data.hook });
  return toDraft(saved, bank);
}

export async function auditDraft(teacherId: string, caseId: string, deps: TeacherDeps = defaults()): Promise<DraftCase> {
  const { repo, ai, now } = deps;
  const row = await ownCase(teacherId, caseId, repo);
  const bank = await repo.listMisconceptions();
  const v = validateCase(row.content, bank);
  if (!v.ok) throw new TeacherError("invalid", "Fix the errors before the audit.");
  let a;
  try {
    a = await ai.auditCase(row.content);
  } catch (e) {
    console.warn("[teacher] audit failed", e instanceof Error ? e.message : e);
    throw new TeacherError("ai_unavailable");
  }
  const audit: AuditReport = {
    ...a,
    code_errors: [],
    code_warnings: v.warnings,
    attempts: (row.audit_report?.attempts ?? 0) + 1,
    audited_at: now().toISOString(),
    content_hash: contentHash(row.content),
  };
  return toDraft(await repo.updateCase(caseId, { audit_report: audit }), bank);
}

/** Rewrites one suspect or one clue with the AI, keeping the rest of the case. The audit must run again after. */
export async function regeneratePart(
  teacherId: string,
  caseId: string,
  part: CasePart,
  note: string,
  deps: TeacherDeps = defaults(),
): Promise<DraftCase> {
  const { repo, ai } = deps;
  const row = await ownCase(teacherId, caseId, repo);
  if (row.status !== "draft") throw new TeacherError("invalid", "Only drafts can be edited.");
  let next: unknown;
  try {
    next = await ai.regeneratePart({ caseContent: row.content, part, note: note.slice(0, 300) });
  } catch (e) {
    if (e instanceof MockUnavailableError) throw new TeacherError("ai_limit");
    console.warn("[teacher] regenerate failed", e instanceof Error ? e.message : e);
    throw new TeacherError("ai_unavailable");
  }
  return saveDraft(teacherId, caseId, next, deps);
}

export async function publishCase(teacherId: string, caseId: string, deps: TeacherDeps = defaults()): Promise<DraftCase> {
  const { repo } = deps;
  const row = await ownCase(teacherId, caseId, repo);
  const bank = await repo.listMisconceptions();
  const draft = toDraft(row, bank);
  if (!draft.validation.ok) throw new TeacherError("invalid", "Fix the errors first.");
  if (!draft.audit?.passed || !draft.auditFresh) throw new TeacherError("audit_needed");
  return toDraft(await repo.updateCase(caseId, { status: "published" }), bank);
}

export { CODE_PATTERN };
