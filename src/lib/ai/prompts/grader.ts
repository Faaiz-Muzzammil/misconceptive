import { z } from "zod";
import type { Case, SuspectId } from "@/lib/case/schema";
import { clueLines, STUDENT_STYLE, studentBlock, UNTRUSTED_NOTE } from "./shared";

/**
 * Reasoning grader (brief section 7.4). Scores clue → concept → conclusion
 * on the case rubric. Code then applies the hard caps in `scoring.ts`, so a
 * lucky guess can never score above 2 of 6 whatever the model says.
 *
 * Code tells the model whether the accused suspect is the culprit, so the
 * model only judges the reasoning. Student feedback after a wrong accusation
 * must not reveal the culprit: the team may still have another try.
 */
export const VERSION = "grader@1";

const Band = z.number().int().min(0).max(2);

export const GraderOutput = z.object({
  clue: Band.describe("0 to 2. Did they cite and use the clue that matters?"),
  concept: Band.describe("0 to 2. Did they state the correct science idea?"),
  conclusion: Band.describe("0 to 2. Did they link clue and science to the right suspect?"),
  misconception_caught: z.boolean().describe("True only if the team clearly rejected the wrong idea using the correct science."),
  student_feedback: z.array(z.string()).describe("Exactly two short lines for the team, each at most 20 words."),
  teacher_feedback: z.string().describe("One line for the teacher, at most 30 words."),
});
export type GraderOutput = z.infer<typeof GraderOutput>;

export interface GraderPromptInput {
  caseContent: Case;
  suspectId: SuspectId;
  citedClueIds: string[];
  conceptNamed: string;
  explanation: string;
  individualAnswers: string[];
}

export function buildGraderSystem(c: Case): string {
  const culprit = c.suspects.find((s) => s.is_culprit)!;
  const key = c.clues.find((cl) => cl.id === c.key_clue_id);
  const r = c.rubric;
  return [
    "You grade one team's accusation in a science mystery game for students aged 11 to 14 in Pakistan. Grade the reasoning, not the writing.",
    "",
    `Case: ${c.title}. ${c.hook}`,
    `Science idea: ${c.concept.name}. ${c.concept.one_line_truth}`,
    `The wrong idea the culprit used: ${c.misconception.wrong_idea}`,
    `The correct idea: ${c.misconception.correct_idea}`,
    `The culprit: ${culprit.id}, ${culprit.name} (${culprit.role}).`,
    `The key clue: ${key?.id}: ${key?.text}`,
    "All clues:",
    clueLines(c),
    `Model reasoning. Clue: ${c.solution.reasoning_chain.clue} Concept: ${c.solution.reasoning_chain.concept} Conclusion: ${c.solution.reasoning_chain.conclusion}`,
    "",
    "Rubric (score 0, 1, 2):",
    `- clue: 0 = ${r.clue[0]} 1 = ${r.clue[1]} 2 = ${r.clue[2]}`,
    `- concept: 0 = ${r.concept[0]} 1 = ${r.concept[1]} 2 = ${r.concept[2]}`,
    `- conclusion: 0 = ${r.conclusion[0]} 1 = ${r.conclusion[1]} 2 = ${r.conclusion[2]}`,
    "",
    "Rules:",
    "- Score only what the team actually wrote. Do not reward length or fancy words. Spelling mistakes do not lose marks.",
    "- A wrong suspect scores 0 for conclusion.",
    "- A correct suspect with no clue and no science is a guess: at most 1 for conclusion and 0 for the rest.",
    "- misconception_caught is true only for the right suspect, with the correct science stated and evidence used.",
    "- Member votes are context only; grade the team's final answer.",
    "",
    "Feedback:",
    "- student_feedback: exactly two lines. Line 1 says how they did. Line 2 gives one next step or the science in one sentence. Warm, honest, specific.",
    "- If the accused suspect is NOT the culprit, never name or hint at the real culprit and never quote the key clue. Point them back to the evidence and the science.",
    "- Never use the words culprit, misconception, rubric or key clue in student feedback.",
    "- teacher_feedback: one plain line on what the team understood or still believes.",
    STUDENT_STYLE,
    "",
    UNTRUSTED_NOTE,
    "Answer with JSON only, matching the schema.",
  ].join("\n");
}

export function buildGraderUser(input: GraderPromptInput): string {
  const c = input.caseContent;
  const accused = c.suspects.find((s) => s.id === input.suspectId);
  const correct = input.suspectId === c.solution.culprit_id;
  return [
    `The team accused ${input.suspectId}, ${accused?.name} (${accused?.role}). This suspect ${correct ? "IS" : "is NOT"} the culprit.`,
    "Clues they cited:",
    clueLines(c, input.citedClueIds) || "(none)",
    "",
    studentBlock("science_idea_named", input.conceptNamed || "(blank)"),
    studentBlock("explanation", input.explanation || "(blank)"),
    studentBlock("member_votes", input.individualAnswers.join("\n") || "(none)"),
  ].join("\n");
}
