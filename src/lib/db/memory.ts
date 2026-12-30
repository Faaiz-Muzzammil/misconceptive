import "server-only";
import { randomUUID } from "node:crypto";
import { misconceptions, topics } from "@/data/bank";
import { seedCases, seedChecks } from "@/data/cases";
import { fixtureClasses, fixtureSessions } from "@/data/fixtures/classes";
import { buildFixtureHistory } from "@/data/fixtures/history";
import type { AccusationRow, CaseRow, CheckAnswerRow, ClassRow, EventRow, SessionRow, TeacherRow, TeamRow } from "@/lib/domain";
import { env } from "@/lib/env";
import { LOCAL_TEACHER_ID } from "@/lib/teacher/local";
import { ConflictError, type Repository } from "./repository";

/**
 * LOCAL_MODE store. Content is seeded from src/data, so it always matches
 * supabase/seed.sql. Everything a teacher or team creates lives in memory on
 * globalThis, so it survives dev hot reloads but resets when the server
 * restarts.
 */
interface Store {
  teachers: Map<string, TeacherRow>;
  classes: Map<string, ClassRow>;
  sessions: Map<string, SessionRow>;
  cases: Map<string, CaseRow>;
  teams: Map<string, TeamRow>;
  events: Map<string, EventRow[]>;
  accusations: Map<string, AccusationRow>;
  checkAnswers: CheckAnswerRow[];
}

const g = globalThis as typeof globalThis & { __misconceptiveStore?: Store };

const clone = <T>(v: T): T => structuredClone(v);
const now = () => new Date().toISOString();
const ACTIVE = ["lobby", "live", "paused"];

function fresh(): Store {
  // A new store has the case library and nothing else. Tests also load classes and past sessions.
  const history = env.TEST_FIXTURES ? buildFixtureHistory(new Date()) : null;
  return {
    teachers: new Map([[LOCAL_TEACHER_ID, { id: LOCAL_TEACHER_ID, name: "", school: null, city: null, language_pref: "en" }]]),
    classes: new Map((history ? fixtureClasses : []).map((k) => [k.id, clone(k)])),
    sessions: new Map((history ? [...fixtureSessions, ...history.sessions] : []).map((s) => [s.id, clone(s)])),
    cases: new Map(seedCases.map((s) => [s.row.id, clone(s.row)])),
    teams: new Map((history?.teams ?? []).map((t) => [t.id, t])),
    events: history?.events ?? new Map(),
    accusations: new Map((history?.accusations ?? []).map((a) => [a.id, a])),
    checkAnswers: [],
  };
}

function store(): Store {
  g.__misconceptiveStore ??= fresh();
  return g.__misconceptiveStore;
}

/** Test helper: back to the starting state. */
export function resetMemoryStore() {
  g.__misconceptiveStore = undefined;
}

const seedCaseIds = new Set(seedCases.map((s) => s.row.id));

/** Library cases are left out: they always come from src/data. */
function serialize(s: Store): string {
  return JSON.stringify({
    teachers: [...s.teachers],
    classes: [...s.classes],
    sessions: [...s.sessions],
    cases: [...s.cases].filter(([id]) => !seedCaseIds.has(id)),
    teams: [...s.teams],
    events: [...s.events],
    accusations: [...s.accusations],
    checkAnswers: s.checkAnswers,
  });
}

function parse(data: string): Store {
  if (!data) return fresh();
  const d = JSON.parse(data);
  return {
    teachers: new Map(d.teachers),
    classes: new Map(d.classes),
    sessions: new Map(d.sessions),
    cases: new Map([...seedCases.map((s) => [s.row.id, clone(s.row)] as const), ...d.cases]),
    teams: new Map(d.teams),
    events: new Map(d.events),
    accusations: new Map(d.accusations),
    checkAnswers: d.checkAnswers,
  };
}

/**
 * Runs one repository call against a saved snapshot (see shared.ts). `data` is
 * the new snapshot, or null when nothing changed. Every method below does its
 * work before its first await, so calls can never see each other's store.
 */
export function runOnSnapshot<T>(snapshot: string, call: () => Promise<T>): { result: Promise<T>; data: string | null } {
  const outer = g.__misconceptiveStore;
  const s = parse(snapshot);
  const before = serialize(s);
  g.__misconceptiveStore = s;
  try {
    const result = call();
    const after = serialize(s);
    return { result, data: after === before ? null : after };
  } finally {
    g.__misconceptiveStore = outer;
  }
}

function need<T>(v: T | undefined, what: string): T {
  if (!v) throw new Error(`${what} not found`);
  return v;
}

export const memoryRepository: Repository = {
  kind: "memory",

  async listTopics() {
    return clone(topics);
  },
  async listMisconceptions(topicId) {
    return clone(topicId ? misconceptions.filter((m) => m.topic_id === topicId) : misconceptions);
  },
  async getMisconception(id) {
    return clone(misconceptions.find((m) => m.id === id) ?? null);
  },
  async listLibraryCases() {
    return clone([...store().cases.values()].filter((r) => r.is_library && r.status === "published").sort((a, b) => a.number - b.number));
  },
  async getCase(idOrSlug) {
    return clone([...store().cases.values()].find((r) => r.id === idOrSlug || r.slug === idOrSlug) ?? null);
  },
  async getChecks(caseId) {
    return clone(seedChecks.filter((c) => c.case_id === caseId));
  },

  async findActiveSessionByJoinCode(code) {
    const s = store();
    const klass = [...s.classes.values()].find((k) => k.join_code === code.toUpperCase());
    const session = klass && [...s.sessions.values()].find((x) => x.class_id === klass.id && ACTIVE.includes(x.status));
    return klass && session ? clone({ session, klass }) : null;
  },
  async getSession(id) {
    return clone(store().sessions.get(id) ?? null);
  },
  async createTeam(input) {
    const s = store();
    for (const t of s.teams.values()) {
      if (t.session_id === input.session_id && t.name.toLowerCase() === input.name.toLowerCase()) {
        throw new ConflictError("Team name taken");
      }
      if (t.resume_code === input.resume_code) throw new ConflictError("Resume code taken");
    }
    const team: TeamRow = { ...clone(input), id: randomUUID(), score: 0, created_at: now() };
    s.teams.set(team.id, team);
    return clone(team);
  },
  async getTeam(id) {
    return clone(store().teams.get(id) ?? null);
  },
  async getTeamByResumeCode(code) {
    for (const t of store().teams.values()) if (t.resume_code === code.toUpperCase()) return clone(t);
    return null;
  },
  async appendEvents(teamId, events) {
    const s = store();
    const list = s.events.get(teamId) ?? [];
    const rows = events.map((e) => ({ ...clone(e), id: randomUUID(), team_id: teamId, created_at: now() }) as EventRow);
    s.events.set(teamId, [...list, ...rows]);
    return clone(rows);
  },
  async listEvents(teamId) {
    return clone(store().events.get(teamId) ?? []);
  },
  async createAccusation(row) {
    const full: AccusationRow = { ...clone(row), teacher_override: null, created_at: now() };
    store().accusations.set(full.id, full);
    return clone(full);
  },
  async saveCheckAnswers(row) {
    const s = store();
    if (s.checkAnswers.some((a) => a.team_id === row.team_id && a.check_id === row.check_id && a.member_nickname === row.member_nickname)) {
      throw new ConflictError("Check already answered");
    }
    const full: CheckAnswerRow = { ...clone(row), id: randomUUID(), created_at: now() };
    s.checkAnswers.push(full);
    return clone(full);
  },

  /* Teacher side ---------------------------------------------------------- */

  async getTeacher(id) {
    return clone(store().teachers.get(id) ?? null);
  },
  async upsertTeacher(row) {
    store().teachers.set(row.id, clone(row));
    return clone(row);
  },
  async listClasses(teacherId) {
    return clone([...store().classes.values()].filter((k) => k.teacher_id === teacherId));
  },
  async getClass(id) {
    return clone(store().classes.get(id) ?? null);
  },
  async createClass(row) {
    const s = store();
    if ([...s.classes.values()].some((k) => k.join_code === row.join_code)) throw new ConflictError("Join code taken");
    const k: ClassRow = { ...clone(row), id: randomUUID() };
    s.classes.set(k.id, k);
    return clone(k);
  },
  async listSessions(classIds) {
    return clone(
      [...store().sessions.values()].filter((x) => classIds.includes(x.class_id)).sort((a, b) => b.created_at.localeCompare(a.created_at)),
    );
  },
  async createSession(row) {
    const s = store();
    if (ACTIVE.includes(row.status) && [...s.sessions.values()].some((x) => x.class_id === row.class_id && ACTIVE.includes(x.status))) {
      throw new ConflictError("Class already has a running session");
    }
    const full: SessionRow = { ...clone(row), id: randomUUID(), started_at: null, ended_at: null, paused_at: null, paused_ms: 0, report: null, created_at: now() };
    s.sessions.set(full.id, full);
    return clone(full);
  },
  async updateSession(id, patch) {
    const s = store();
    const cur = need(s.sessions.get(id), "Session");
    if (patch.status && ACTIVE.includes(patch.status) && !ACTIVE.includes(cur.status)) {
      if ([...s.sessions.values()].some((x) => x.id !== id && x.class_id === cur.class_id && ACTIVE.includes(x.status))) {
        throw new ConflictError("Class already has a running session");
      }
    }
    const next = { ...cur, ...clone(patch) };
    s.sessions.set(id, next);
    return clone(next);
  },
  async listTeams(sessionId) {
    return clone([...store().teams.values()].filter((t) => t.session_id === sessionId).sort((a, b) => a.created_at.localeCompare(b.created_at)));
  },
  async listTeamsForSessions(sessionIds) {
    const wanted = new Set(sessionIds);
    return clone([...store().teams.values()].filter((t) => wanted.has(t.session_id)).sort((a, b) => a.created_at.localeCompare(b.created_at)));
  },
  async listEventsForTeams(teamIds) {
    const s = store();
    return clone(teamIds.flatMap((id) => s.events.get(id) ?? []));
  },
  async listAccusations(teamIds) {
    return clone([...store().accusations.values()].filter((a) => teamIds.includes(a.team_id)).sort((a, b) => a.created_at.localeCompare(b.created_at)));
  },
  async setTeacherOverride(accusationId, override) {
    const s = store();
    const cur = need(s.accusations.get(accusationId), "Accusation");
    const next = { ...cur, teacher_override: clone(override) };
    s.accusations.set(accusationId, next);
    return clone(next);
  },
  async listCasesForTeacher(teacherId) {
    return clone(
      [...store().cases.values()]
        .filter((c) => (c.is_library && c.status === "published") || c.created_by === teacherId)
        .sort((a, b) => a.number - b.number),
    );
  },
  async createCase(row) {
    const s = store();
    if ([...s.cases.values()].some((c) => c.slug === row.slug)) throw new ConflictError("Slug taken");
    const number = Math.max(0, ...[...s.cases.values()].map((c) => c.number)) + 1;
    const full: CaseRow = { ...clone(row), id: randomUUID(), number };
    s.cases.set(full.id, full);
    return clone(full);
  },
  async updateCase(id, patch) {
    const s = store();
    const cur = need(s.cases.get(id), "Case");
    const next = { ...cur, ...clone(patch) };
    s.cases.set(id, next);
    return clone(next);
  },
};
