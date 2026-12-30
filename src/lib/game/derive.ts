import type { SuspectId } from "@/lib/case/schema";
import type { EventPayloads, EventRow } from "@/lib/domain";

/**
 * Everything a team has done, folded from its event log. The log is the
 * source of truth: nothing here is stored anywhere else.
 * Pure, so it is easy to test and safe to run on every request.
 */

export interface ChatLine {
  from: "team" | "suspect";
  text: string;
  /** Suspect lines only. */
  deflected?: boolean;
  cracked?: boolean;
}

export interface GradedAccusation {
  id: string;
  suspect_id: SuspectId;
  cited_clue_ids: string[];
  concept_named: string;
  explanation: string;
  pasted: boolean;
  correct: boolean;
  scores: EventPayloads["graded"]["scores"];
  misconception_caught: boolean;
  student_feedback: [string, string];
}

export interface DerivedTeamState {
  joinedAt: string | null;
  questionsUsed: number;
  chats: Record<SuspectId, ChatLine[]>;
  unlockedClueIds: string[];
  gateAttempts: Record<string, number>;
  /**
   * The team's own answer that opened each locked clue, in their words. Safe
   * to send back to the team: it is what they typed, not the answer key.
   * The chat offers it with the clue, so a team can confront a suspect.
   */
  gateAnswers: Record<string, string>;
  hints: { level: number; text: string }[];
  /** Hints the teacher pushed. Free: they do not count against the team's hints. */
  teacherHints: string[];
  accusations: GradedAccusation[];
  outcome: "solved" | "closed" | null;
  checksDone: { pre: boolean; post: boolean };
}

export function deriveTeamState(events: readonly EventRow[], maxAccusations: number): DerivedTeamState {
  const s: DerivedTeamState = {
    joinedAt: null,
    questionsUsed: 0,
    chats: { A: [], B: [], C: [] },
    unlockedClueIds: [],
    gateAttempts: {},
    gateAnswers: {},
    hints: [],
    teacherHints: [],
    accusations: [],
    outcome: null,
    checksDone: { pre: false, post: false },
  };
  const pending = new Map<string, EventPayloads["accusation"]>();

  for (const e of events) {
    switch (e.type) {
      case "joined":
        s.joinedAt ??= e.created_at;
        break;
      case "question_asked":
        s.questionsUsed += 1;
        s.chats[e.payload.suspect_id].push({ from: "team", text: e.payload.text });
        break;
      case "suspect_replied":
        s.chats[e.payload.suspect_id].push({
          from: "suspect",
          text: e.payload.text,
          deflected: e.payload.deflected,
          cracked: e.payload.cracked,
        });
        break;
      case "gate_attempted":
        s.gateAttempts[e.payload.clue_id] = (s.gateAttempts[e.payload.clue_id] ?? 0) + 1;
        if (e.payload.verdict === "correct") s.gateAnswers[e.payload.clue_id] ??= e.payload.answer;
        break;
      case "clue_unlocked":
        if (!s.unlockedClueIds.includes(e.payload.clue_id)) s.unlockedClueIds.push(e.payload.clue_id);
        break;
      case "hint_used":
        s.hints.push({ level: e.payload.level, text: e.payload.text });
        break;
      case "accusation":
        pending.set(e.payload.accusation_id, e.payload);
        break;
      case "graded": {
        const a = pending.get(e.payload.accusation_id);
        if (!a) break;
        s.accusations.push({
          id: a.accusation_id,
          suspect_id: a.suspect_id,
          cited_clue_ids: a.cited_clue_ids,
          concept_named: a.concept_named,
          explanation: a.explanation,
          pasted: a.pasted,
          correct: e.payload.correct,
          scores: e.payload.scores,
          misconception_caught: e.payload.misconception_caught,
          student_feedback: e.payload.student_feedback,
        });
        break;
      }
      case "check_answered":
        s.checksDone[e.payload.phase] = true;
        break;
      case "teacher_hint":
        s.teacherHints.push(e.payload.text);
        break;
      case "individual_answer":
      case "input_flagged":
        break;
    }
  }

  if (s.accusations.some((a) => a.correct)) s.outcome = "solved";
  else if (s.accusations.length >= maxAccusations) s.outcome = "closed";
  return s;
}
