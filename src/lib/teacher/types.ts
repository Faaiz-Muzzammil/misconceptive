import type { Case } from "@/lib/case/schema";
import type { AuditReport, CaseStatus, ClassRow, Grade, SessionReport, SessionSettings, SessionStatus } from "@/lib/domain";

/**
 * Shapes the teacher pages receive. Teachers own their cases, so these may
 * carry full case content; they never reach a student route.
 */

export type TeacherErrorCode =
  | "not_signed_in"
  | "not_found"
  | "invalid"
  | "class_busy"
  | "not_published"
  | "audit_needed"
  | "ai_unavailable"
  | "ai_limit"
  | "rate_limited"
  | "offline"
  | "server";

export type ActionResult<T> = { ok: true; data: T } | { ok: false; code: TeacherErrorCode };

export interface ClassSummary extends ClassRow {
  activeSessionId: string | null;
  activeStatus: SessionStatus | null;
}

export interface SessionSummary {
  id: string;
  status: SessionStatus;
  classId: string;
  className: string;
  caseId: string;
  caseTitle: string;
  caseNumber: number;
  createdAt: string;
  teamCount: number;
}

export interface DashboardData {
  teacherName: string;
  classes: ClassSummary[];
  sessions: SessionSummary[];
}

export interface CaseSummary {
  id: string;
  number: number;
  title: string;
  hook: string;
  topicId: string;
  topicConcept: string;
  grade: Grade;
  misconceptionId: string;
  wrongIdea: string;
  language: Case["language"];
  status: CaseStatus;
  isLibrary: boolean;
  mine: boolean;
  auditPassed: boolean | null;
}

export type TeamPhase = "warm_up" | "reading" | "investigating" | "solved" | "out_of_tries" | "last_check" | "finished";

export interface LiveTeam {
  id: string;
  name: string;
  members: string[];
  phase: TeamPhase;
  questionsUsed: number;
  cluesOpened: number;
  hintsUsed: number;
  accusations: number;
  caught: boolean;
  lastActivityAt: string;
  /** Why the team may need the teacher, or null. */
  stuck: "idle" | "gate" | "no_questions" | null;
  flags: { wellbeing: number; blocked: number };
}

export interface LiveSnapshot {
  session: {
    id: string;
    status: SessionStatus;
    settings: SessionSettings;
    startedAt: string | null;
    pausedAt: string | null;
    /** When the clock runs out (pauses included), or null with no clock or before the start. */
    timerEndsAt: string | null;
    hasReport: boolean;
  };
  klass: { id: string; name: string; grade: Grade; joinCode: string };
  caseInfo: { id: string; number: number; title: string; concept: string; gatedClues: number };
  teams: LiveTeam[];
  teacherHints: string[];
  now: string;
}

export interface DraftCase {
  id: string;
  number: number;
  status: CaseStatus;
  content: Case;
  audit: AuditReport | null;
  /** The audit ran on exactly this content. */
  auditFresh: boolean;
  validation: { ok: boolean; errors: string[]; warnings: string[] };
}

export type { SessionReport };
