import { wordCount } from "@/lib/text";

/**
 * Scoring rules that must hold whatever the AI grader says (brief gap 4).
 * The grader proposes scores; these caps are applied in code afterwards.
 */

export type Band = 0 | 1 | 2;

export interface RubricScores {
  clue: Band;
  concept: Band;
  conclusion: Band;
}

export interface ScoringContext {
  correctSuspect: boolean;
  /** The team's own words explanation. */
  explanation: string;
  /** How many clues the team cited. Zero means no evidence, whatever a model says. */
  citedClueCount: number;
  /** The science idea the team named, possibly blank. */
  conceptNamed: string;
}

export const MIN_EXPLANATION_WORDS = 5;

const clamp = (n: number): Band => (n <= 0 ? 0 : n >= 2 ? 2 : 1) as Band;

export function applyScoringCaps(raw: RubricScores, ctx: ScoringContext): RubricScores {
  const clue = clamp(raw.clue);
  let concept = clamp(raw.concept);
  let conclusion = clamp(raw.conclusion);

  // Scores must rest on what the team actually submitted, not on a model's say so.
  const short = wordCount(ctx.explanation) < MIN_EXPLANATION_WORDS;
  const noEvidence = ctx.citedClueCount === 0;
  const noScience = short && wordCount(ctx.conceptNamed) === 0;
  const clueScore = noEvidence ? 0 : clue;
  if (noScience) concept = 0;

  // A wrong suspect can never earn conclusion points.
  if (!ctx.correctSuspect) conclusion = 0;

  // Too short to show reasoning: concept and conclusion cap at 1.
  if (short) {
    concept = Math.min(concept, 1) as Band;
    conclusion = Math.min(conclusion, 1) as Band;
  }

  // No science idea: the conclusion is a guess, so it caps at 1.
  if (concept === 0) conclusion = Math.min(conclusion, 1) as Band;

  // A correct culprit with no reasoning scores 2/6 at most.
  if (clueScore === 0 && concept === 0) conclusion = Math.min(conclusion, 1) as Band;

  return { clue: clueScore, concept, conclusion };
}

export function total(s: RubricScores): number {
  return s.clue + s.concept + s.conclusion;
}

/** Caught means: right suspect, the correct idea stated, and evidence cited. */
export function isMisconceptionCaught(s: RubricScores, correctSuspect: boolean): boolean {
  return correctSuspect && s.concept === 2 && s.clue >= 1;
}
