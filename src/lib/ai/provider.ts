import type { Case, SettingHint, SuspectId } from "@/lib/case/schema";
import type { RubricScores } from "@/lib/game/scoring";
import type { AuditReport, Grade, Misconception, Topic } from "@/lib/domain";

/**
 * One interface for every AI component (brief section 7). The Claude
 * provider (Phase 5) and the deterministic mock (LOCAL_MODE) both implement it.
 * Callers never know which one they have.
 */

export interface ChatTurn {
  from: "team" | "suspect";
  text: string;
}

export interface SuspectReplyInput {
  caseContent: Case;
  suspectId: SuspectId;
  question: string;
  history: ChatTurn[];
  /** Clue ids the team has opened so far. */
  unlockedClueIds: string[];
}

export interface SuspectReply {
  text: string;
  /** True when the culprit has cracked in character. */
  cracked: boolean;
  /** True when the message was meta, off topic or a jailbreak attempt. */
  deflected: boolean;
}

export type GateVerdict = "correct" | "partial" | "incorrect";

export interface GateCheckInput {
  caseContent: Case;
  clueId: string;
  answer: string;
}

export interface GateCheckResult {
  verdict: GateVerdict;
  /** Present when verdict is partial or incorrect. */
  nudge?: string;
}

export interface AccusationInput {
  caseContent: Case;
  suspectId: SuspectId;
  citedClueIds: string[];
  conceptNamed: string;
  explanation: string;
  individualAnswers: string[];
}

export interface GradeResult {
  /** Already passed through `applyScoringCaps`. */
  scores: RubricScores;
  misconception_caught: boolean;
  /** Two short lines for students. */
  student_feedback: [string, string];
  /** One line for the teacher. */
  teacher_feedback: string;
}

export interface GenerateCaseInput {
  topic: Topic;
  misconception: Misconception;
  grade: Grade;
  language: Case["language"];
  setting: SettingHint;
  /** Problems found in the previous attempt, fed back on a retry. */
  previousProblems?: string[];
}

/** One suspect or one clue the teacher wants rewritten. */
export type CasePart = { kind: "suspect"; id: SuspectId } | { kind: "clue"; id: string };

export interface RegeneratePartInput {
  caseContent: Case;
  part: CasePart;
  /** Optional words from the teacher about what to change. */
  note?: string;
}

export interface ReportInput {
  caseTitle: string;
  misconception: Misconception;
  teams: {
    name: string;
    solved: boolean;
    misconception_caught: boolean;
    scores: RubricScores | null;
    questions_used: number;
    hints_used: number;
  }[];
}

export interface ReportSummary {
  summary: string;
  teams_needing_help: string[];
  reteach: [string, string, string];
}

export interface AiProvider {
  readonly name: "mock" | "claude";
  suspectReply(input: SuspectReplyInput): Promise<SuspectReply>;
  checkGate(input: GateCheckInput): Promise<GateCheckResult>;
  gradeAccusation(input: AccusationInput): Promise<GradeResult>;
  /** Returns unvalidated JSON. Callers must run `validateCase`. */
  generateCase(input: GenerateCaseInput): Promise<unknown>;
  /**
   * Rewrites one suspect or one clue and returns the whole case as
   * unvalidated JSON. Ids, the culprit flag, gate type and links stay fixed.
   */
  regeneratePart(input: RegeneratePartInput): Promise<unknown>;
  auditCase(caseContent: Case): Promise<Pick<AuditReport, "passed" | "believer" | "knower">>;
  writeReport(input: ReportInput): Promise<ReportSummary>;
}
