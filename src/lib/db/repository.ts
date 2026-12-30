import type {
  AccusationRow,
  CaseRow,
  CheckAnswerRow,
  CheckRow,
  ClassRow,
  EventRow,
  GameEventInput,
  Misconception,
  SessionRow,
  TeacherOverride,
  TeacherRow,
  TeamRow,
  Topic,
} from "@/lib/domain";

export type SessionPatch = Partial<Pick<SessionRow, "status" | "settings" | "started_at" | "ended_at" | "paused_at" | "paused_ms" | "report">>;
export type CasePatch = Partial<Pick<CaseRow, "title" | "hook" | "status" | "content" | "audit_report">>;

/** A write that clashes with a unique rule, for example a taken team name. */
export class ConflictError extends Error {
  readonly code = "conflict";
}

/**
 * Data access contract. The in-memory adapter (LOCAL_MODE) and the Supabase
 * adapter both implement it. All student reads and writes go through server
 * routes that use this interface with the service role; students never touch
 * tables directly.
 */
export interface Repository {
  readonly kind: "memory" | "supabase";

  // Content
  listTopics(): Promise<Topic[]>;
  listMisconceptions(topicId?: string): Promise<Misconception[]>;
  getMisconception(id: string): Promise<Misconception | null>;
  /** Published library cases. Full content: server use only. */
  listLibraryCases(): Promise<CaseRow[]>;
  getCase(idOrSlug: string): Promise<CaseRow | null>;
  getChecks(caseId: string): Promise<CheckRow[]>;

  // Play
  /** The running (lobby, live or paused) session for a class join code. */
  findActiveSessionByJoinCode(code: string): Promise<{ session: SessionRow; klass: ClassRow } | null>;
  getSession(id: string): Promise<SessionRow | null>;
  /** Throws ConflictError when the name or resume code is taken. */
  createTeam(team: Omit<TeamRow, "id" | "created_at" | "score">): Promise<TeamRow>;
  getTeam(id: string): Promise<TeamRow | null>;
  getTeamByResumeCode(code: string): Promise<TeamRow | null>;
  appendEvents(teamId: string, events: GameEventInput[]): Promise<EventRow[]>;
  /** Oldest first. */
  listEvents(teamId: string): Promise<EventRow[]>;
  createAccusation(row: Omit<AccusationRow, "created_at" | "teacher_override">): Promise<AccusationRow>;
  /** Throws ConflictError when this member already answered this check. */
  saveCheckAnswers(row: Omit<CheckAnswerRow, "id" | "created_at">): Promise<CheckAnswerRow>;

  // Teacher side. Callers (src/lib/teacher) check ownership before every call.
  getTeacher(id: string): Promise<TeacherRow | null>;
  upsertTeacher(row: TeacherRow): Promise<TeacherRow>;
  listClasses(teacherId: string): Promise<ClassRow[]>;
  getClass(id: string): Promise<ClassRow | null>;
  /** Throws ConflictError when the join code is taken. */
  createClass(row: Omit<ClassRow, "id">): Promise<ClassRow>;
  /** Newest first. */
  listSessions(classIds: string[]): Promise<SessionRow[]>;
  /** Throws ConflictError when the class already has a running session. */
  createSession(row: Pick<SessionRow, "case_id" | "class_id" | "status" | "settings">): Promise<SessionRow>;
  updateSession(id: string, patch: SessionPatch): Promise<SessionRow>;
  /** Oldest first. */
  listTeams(sessionId: string): Promise<TeamRow[]>;
  /** Teams of many sessions in one read, oldest first. */
  listTeamsForSessions(sessionIds: string[]): Promise<TeamRow[]>;
  /** Every event of these teams. Each team's events come oldest first. */
  listEventsForTeams(teamIds: string[]): Promise<EventRow[]>;
  listAccusations(teamIds: string[]): Promise<AccusationRow[]>;
  setTeacherOverride(accusationId: string, override: TeacherOverride | null): Promise<AccusationRow>;
  /** Published library cases plus every case this teacher created, any status. */
  listCasesForTeacher(teacherId: string): Promise<CaseRow[]>;
  createCase(row: Omit<CaseRow, "id" | "number">): Promise<CaseRow>;
  updateCase(id: string, patch: CasePatch): Promise<CaseRow>;
}
