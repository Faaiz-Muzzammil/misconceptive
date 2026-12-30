import { z } from "zod";
import type { ReportInput } from "../provider";
import { UNTRUSTED_NOTE } from "./shared";

/**
 * Report writer (brief section 7.5). Turns one session's results into a short
 * teacher summary. Team names were typed by students, so they are data.
 */
export const VERSION = "report@1";

export const ReportOutput = z.object({
  summary: z.string().describe("Two or three sentences for the teacher."),
  teams_needing_help: z.array(z.string()).describe("Team names copied exactly from the results."),
  reteach: z.array(z.string()).describe("Exactly three short lines: a five minute reteach plan."),
});
export type ReportOutput = z.infer<typeof ReportOutput>;

export function buildReportSystem(): string {
  return [
    "You help a science teacher in Pakistan (grades 6 to 8) read the results of a class mystery game.",
    "Each case hides one common misconception. Teams win by using the correct science.",
    "",
    "Write:",
    "- summary: two or three plain sentences. How many teams caught the misconception, what most teams did, anything surprising. Use only the numbers given.",
    "- teams_needing_help: names of teams that did not catch the misconception or scored 2 or less out of 6. Copy names exactly.",
    "- reteach: exactly three short lines a teacher can use tomorrow in five minutes: a question to ask, a quick demonstration or example, and the correct idea in one sentence.",
    "",
    "Never invent numbers, sources or research. Plain text only. No dash characters.",
    UNTRUSTED_NOTE,
    "Answer with JSON only, matching the schema.",
  ].join("\n");
}

export function buildReportUser({ caseTitle, misconception, teams }: ReportInput): string {
  const rows = teams.map((t) => ({
    team: t.name.replace(/[<>]/g, " "),
    solved: t.solved,
    misconception_caught: t.misconception_caught,
    score_out_of_6: t.scores ? t.scores.clue + t.scores.concept + t.scores.conclusion : null,
    questions_used: t.questions_used,
    hints_used: t.hints_used,
  }));
  return [
    `Case: ${caseTitle}`,
    `Misconception: ${misconception.wrong_idea}`,
    `Correct idea: ${misconception.correct_idea}`,
    `Why students believe it: ${misconception.why_students_believe_it}`,
    `Probe question: ${misconception.probe_question}`,
    "",
    "<class_results>",
    JSON.stringify(rows, null, 1),
    "</class_results>",
  ].join("\n");
}
