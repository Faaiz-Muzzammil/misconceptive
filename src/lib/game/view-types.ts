import type { PublicCase, CaseReveal } from "@/lib/case/redact";
import type { SuspectId } from "@/lib/case/schema";
import type { Member, Role } from "@/lib/domain";
import type { ChatLine, GradedAccusation } from "./derive";

/**
 * What a student device receives. Built only on the server, from the event
 * log and `toPublicCase`. `reveal` is present only once the case is over.
 * Safe to import from client code (types only, no case data).
 */

export type Stage = "pre_check" | "investigating" | "post_check" | "done";

/** The session as a team sees it. "lobby" means joined but not started yet. */
export type LiveStatus = "lobby" | "live" | "paused" | "ended";

export interface PublicCheckQuestion {
  id: string;
  prompt: string;
  answers: { id: string; text: string }[];
  reasons: { id: string; text: string }[];
}

export interface TeamView {
  /** Grows with every event in the team's log. A device ignores a view older than the one it has. */
  version: number;
  session: {
    caseNumber: number;
    status: LiveStatus;
    /** ISO time the team's clock runs out, or null for no timer or not started. Excludes the current pause. */
    timerEndsAt: string | null;
    /** Set while paused: the clock stands still at this moment. */
    pausedAt: string | null;
    timerMinutes: number;
    maxQuestions: number;
    maxAccusations: number;
    hintsOn: boolean;
  };
  team: { name: string; members: Member[]; resumeCode: string };
  case: PublicCase;
  stage: Stage;
  outcome: "solved" | "closed" | null;
  questionsUsed: number;
  questionsLeft: number;
  chats: Record<SuspectId, ChatLine[]>;
  gateAttempts: Record<string, number>;
  /** The team's own words that opened each locked clue (never the answer key). */
  gateAnswers: Record<string, string>;
  hints: string[];
  hintsLeft: number;
  /** Hints pushed by the teacher, oldest first. */
  teacherHints: string[];
  /** Graded accusations, oldest first. */
  accusations: GradedAccusation[];
  accusationsLeft: number;
  /** Questions without answer keys, when a check is due. */
  check: { phase: "pre" | "post"; questions: PublicCheckQuestion[] } | null;
  reveal: CaseReveal | null;
}

export type { ChatLine, GradedAccusation, Member, Role };

export const ROLE_ORDER: Role[] = ["detective", "analyst", "recorder"];

/** Error codes the play API returns. The client maps each to friendly copy. */
export type PlayErrorCode =
  | "bad_code"
  | "session_closed"
  | "name_taken"
  | "bad_resume_code"
  | "not_joined"
  | "question_cap"
  | "time_up"
  | "case_over"
  | "no_accusations"
  | "no_hints"
  | "already_open"
  | "invalid"
  | "too_long"
  | "blocked_input"
  | "not_started"
  | "paused"
  | "wellbeing"
  | "rate_limited"
  | "ai_unavailable"
  | "server";
