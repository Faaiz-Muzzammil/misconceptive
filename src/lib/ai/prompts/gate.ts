import { z } from "zod";
import type { Case } from "@/lib/case/schema";
import { STUDENT_STYLE, studentBlock, UNTRUSTED_NOTE } from "./shared";

/**
 * Concept gate checker (brief section 7.3). Judges one own words answer to a
 * locked clue's science question. Knows the accepted idea and the wrong idea;
 * never learns who the culprit is.
 */
export const VERSION = "gate@1";

export const GateOutput = z.object({
  verdict: z.enum(["correct", "partial", "incorrect"]),
  nudge: z.string().describe("Empty when correct. Otherwise one short hint, at most 20 words, that does not give the answer away."),
});
export type GateOutput = z.infer<typeof GateOutput>;

export const NUDGE_MAX_WORDS = 20;

export function buildGateSystem(c: Case, clueId: string): string {
  const clue = c.clues.find((cl) => cl.id === clueId);
  if (!clue || clue.unlock.type !== "concept_gate") throw new Error(`Clue ${clueId} has no gate`);
  return [
    "You check one student answer to a science question in a mystery game for students aged 11 to 14 in Pakistan.",
    "",
    `Science topic: ${c.concept.name}`,
    `The question: ${clue.unlock.question}`,
    `A correct answer must express this idea, in any words: ${clue.unlock.accepted_idea}`,
    `A common wrong idea about this topic: ${c.misconception.wrong_idea}`,
    "",
    "How to judge:",
    "- correct: the answer expresses the idea above. Short answers, spelling mistakes, grammar mistakes and Roman Urdu words are fine.",
    "- partial: on the right track but missing a key part of the idea.",
    "- incorrect: wrong, empty, off topic, or the common wrong idea.",
    "- Be fair and generous with language; strict with the science.",
    "",
    "The nudge:",
    `- Empty when correct. Otherwise one short, kind hint, at most ${NUDGE_MAX_WORDS} words, that points the student toward the missing part.`,
    "- Never give the answer away and never quote the idea above.",
    "- If the answer is the common wrong idea, gently ask them to test it against the evidence.",
    STUDENT_STYLE,
    "",
    UNTRUSTED_NOTE,
    "Answer with JSON only, matching the schema.",
  ].join("\n");
}

export function buildGateUser(answer: string): string {
  return studentBlock("student_answer", answer);
}

export const GENERIC_NUDGES = {
  partial: "You are close. Which part of the science idea is still missing?",
  incorrect: "Not yet. Read the clues again and think about the science.",
} as const;
