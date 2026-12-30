import type { Case } from "@/lib/case/schema";

/** Row shapes shared by the repository adapters. Mirrors supabase/migrations. */

export type Grade = 6 | 7 | 8;

export interface Topic {
  id: string;
  subject: "science";
  grade: Grade;
  unit: string;
  concept: string;
  /** Editable. Maps to the National Curriculum of Pakistan, science. */
  curriculum_ref: string;
}

export interface Misconception {
  id: string;
  topic_id: string;
  wrong_idea: string;
  correct_idea: string;
  why_students_believe_it: string;
  probe_question: string;
  source: string;
}

export type CaseStatus = "draft" | "published" | "archived";

export interface AuditReport {
  passed: boolean;
  believer: { identified_unique_culprit: boolean; picked: string | null; reasoning: string };
  knower: { identified_unique_culprit: boolean; picked: string | null; reasoning: string };
  code_errors: string[];
  code_warnings: string[];
  attempts: number;
  audited_at: string;
  /** Hash of the case content this audit ran on. Publishing needs it to match the current content. */
  content_hash?: string;
}

export interface TeacherRow {
  id: string;
  name: string;
  school: string | null;
  city: string | null;
  language_pref: "en" | "ur-Latn" | "ur";
}

export interface CaseRow {
  id: string;
  /** Display number in the library, for example 1 → "No. 001". */
  number: number;
  slug: string;
  topic_id: string;
  misconception_id: string;
  title: string;
  hook: string;
  language: Case["language"];
  status: CaseStatus;
  is_library: boolean;
  created_by: string | null;
  content: Case;
  audit_report: AuditReport | null;
}

/** Two tier check: an answer tier and a reason tier. */
export interface CheckOption {
  id: string;
  text: string;
  correct: boolean;
  /** Set when choosing this option signals a bank misconception. */
  misconception_id?: string;
}

export interface CheckQuestion {
  id: string;
  prompt: string;
  answers: CheckOption[];
  reasons: CheckOption[];
}

export interface CheckRow {
  id: string;
  case_id: string;
  phase: "pre" | "post";
  questions: CheckQuestion[];
}

/* ---------------------------------------------------------------------------
   Game rows (Phase 4). Students have no accounts: a team is the unit, and
   the event log is the source of truth for everything they did.
   ------------------------------------------------------------------------ */

export type Role = "detective" | "analyst" | "recorder";

export interface Member {
  nickname: string;
  role: Role;
}

export interface SessionSettings {
  timer_minutes: number;
  max_questions: number;
  max_accusations: number;
  hints_on: boolean;
  pre_post_check_on: boolean;
}

export type SessionStatus = "draft" | "ready" | "lobby" | "live" | "paused" | "ended" | "report_ready";

export interface ClassRow {
  id: string;
  teacher_id: string;
  name: string;
  grade: Grade;
  join_code: string;
}

export interface SessionRow {
  id: string;
  case_id: string;
  class_id: string;
  status: SessionStatus;
  settings: SessionSettings;
  started_at: string | null;
  ended_at: string | null;
  /** Set while paused. The team timer stands still from here. */
  paused_at: string | null;
  /** Total time spent paused before the current pause, added to every team timer. */
  paused_ms: number;
  /** The AI report summary, written once the session ends. */
  report: SessionReport | null;
  created_at: string;
}

/** Cached report writer output (brief section 7.5). */
export interface SessionReport {
  summary: string;
  teams_needing_help: string[];
  reteach: [string, string, string];
  generated_at: string;
}

export interface TeamRow {
  id: string;
  session_id: string;
  name: string;
  members: Member[];
  /** Lets a team pick up on another device. Same alphabet as join codes. */
  resume_code: string;
  score: number;
  created_at: string;
}

/** Event payloads, one per type in the events table check constraint. */
export interface EventPayloads {
  joined: { members: Member[] };
  question_asked: { suspect_id: "A" | "B" | "C"; text: string };
  suspect_replied: { suspect_id: "A" | "B" | "C"; text: string; cracked: boolean; deflected: boolean };
  gate_attempted: { clue_id: string; answer: string; verdict: "correct" | "partial" | "incorrect" };
  clue_unlocked: { clue_id: string };
  hint_used: { level: number; text: string };
  individual_answer: { accusation_id: string; nickname: string; suspect_id: "A" | "B" | "C"; reason: string };
  accusation: {
    accusation_id: string;
    suspect_id: "A" | "B" | "C";
    cited_clue_ids: string[];
    concept_named: string;
    explanation: string;
    /** The explanation box received a paste (gap 5). Shown to the teacher. */
    pasted: boolean;
  };
  graded: {
    accusation_id: string;
    correct: boolean;
    scores: { clue: 0 | 1 | 2; concept: 0 | 1 | 2; conclusion: 0 | 1 | 2 };
    misconception_caught: boolean;
    student_feedback: [string, string];
    teacher_feedback: string;
  };
  check_answered: { phase: "pre" | "post"; answers: CheckAnswer[]; correct_answers: number; correct_reasons: number; misconceptions: string[] };
  /** Student text blocked by the input screen. The text itself is never stored. */
  input_flagged: { where: "question" | "gate" | "accusation"; reason: "personal_info" | "abuse" | "wellbeing" };
  /** A hint the teacher pushed to every team. Free: it does not use up the team's hints. */
  teacher_hint: { text: string };
}

export type EventType = keyof EventPayloads;

export type GameEventInput = { [K in EventType]: { type: K; payload: EventPayloads[K] } }[EventType];

export type EventRow = GameEventInput & { id: string; team_id: string; created_at: string };

export interface AccusationRow {
  id: string;
  team_id: string;
  suspect_id: "A" | "B" | "C";
  cited_clue_ids: string[];
  concept_named: string;
  explanation: string;
  scores: { clue: 0 | 1 | 2; concept: 0 | 1 | 2; conclusion: 0 | 1 | 2 } | null;
  feedback: { student: [string, string]; teacher: string } | null;
  misconception_caught: boolean | null;
  teacher_override: TeacherOverride | null;
  created_at: string;
}

/** A teacher's correction of the AI grade. Reports use it in place of the AI scores. */
export interface TeacherOverride {
  scores: { clue: 0 | 1 | 2; concept: 0 | 1 | 2; conclusion: 0 | 1 | 2 };
  misconception_caught: boolean;
  note: string;
  at: string;
}

export interface CheckAnswer {
  question_id: string;
  answer_id: string;
  reason_id: string;
}

export interface CheckAnswerRow {
  id: string;
  team_id: string;
  check_id: string;
  member_nickname: string;
  answers: CheckAnswer[];
  created_at: string;
}
