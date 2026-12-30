import type { SuspectId } from "@/lib/case/schema";
import type { CaseRow, CheckQuestion } from "@/lib/domain";

/** A keyword group matches when any one of its words appears in the text. */
export type KeywordGroups = string[][];

/**
 * Scripted data the mock AI provider uses in LOCAL_MODE so the whole game runs
 * offline and deterministically. Never sent to the client.
 */
export interface CaseScript {
  /** All groups must match for the team to have "named the concept". */
  concept_keywords: KeywordGroups;
  /** All groups must match for the team to have "shown the key clue". */
  key_clue_keywords: KeywordGroups;
  /** Words that signal the misconception itself in a team's answer. */
  misconception_keywords: KeywordGroups;
  /** The culprit's in character line once shown key clue + concept. */
  crack_line: string;
  /** In character reply when pressed on the science before cracking. */
  culprit_defence: string;
  /** In character deflection for meta, jailbreak or off topic messages. */
  deflections: Record<SuspectId, string>;
  /** Said when the suspect has shared every truth. */
  nothing_more: Record<SuspectId, string>;
  /** Suggested first questions for shy teams. */
  starters: Record<SuspectId, string[]>;
  /** Gate checker data per gated clue id. */
  gates: Record<string, { groups: KeywordGroups; nudge: string }>;
}

export interface SeedCase {
  row: CaseRow;
  script: CaseScript;
  /** Same questions before and after the case, so the shift is comparable. */
  check: CheckQuestion[];
}
