import { z } from "zod";
import { dyingGarden } from "@/data/cases/dying-garden";
import { CaseLanguage, ClueSchema, SuspectSchema } from "@/lib/case/schema";
import { MAX_CLUE_WORDS } from "@/lib/case/validate";
import type { GenerateCaseInput } from "../provider";
import { STUDENT_STYLE } from "./shared";

/**
 * Case generator (brief section 7.1). Writes one Case JSON for a bank
 * misconception. It never invents a misconception: the wrong idea is handed
 * in from the bank and must be copied word for word.
 *
 * The model output is checked three times before anyone sees it: the JSON
 * schema below (structured output), then `validateCase` (section 6 rules),
 * then the two persona audit. Problems from a failed attempt are fed back in.
 */
export const VERSION = "generator@1";

const text = z.string();
const Row = z.array(text).describe("Exactly three descriptors: for a score of 0, 1 and 2.");

/** The shape the model fills in. Same as CaseSchema, with arrays where JSON schema cannot express tuples. */
export const GeneratorOutput = z.object({
  title: text,
  hook: text,
  setting: text,
  language: CaseLanguage,
  concept: z.object({ name: text, one_line_truth: text }),
  misconception: z.object({ id: text, wrong_idea: text, correct_idea: text }),
  suspects: z.array(SuspectSchema).describe("Exactly three suspects with ids A, B and C."),
  clues: z.array(ClueSchema).describe("Four to six clues with ids c1 to c6."),
  key_clue_id: text,
  solution: z.object({
    culprit_id: z.enum(["A", "B", "C"]),
    reasoning_chain: z.object({ clue: text, concept: text, conclusion: text }),
  }),
  debrief: z.object({ explanation: text, real_world_link: text }),
  rubric: z.object({ clue: Row, concept: Row, conclusion: Row }),
});

const SETTINGS: Record<GenerateCaseInput["setting"], string> = {
  school: "a school in Pakistan: a classroom, the science lab, the canteen or the playground",
  bazaar: "a bazaar in a Pakistani town: shops, stalls, a chai dhaba",
  village: "a village in Pakistan: fields, a courtyard, a well, animals",
  home: "a family home in a Pakistani city: kitchen, rooftop, garden",
};

export function buildGeneratorSystem(): string {
  return [
    "You write short science mystery cases for students in grades 6 to 8 in Pakistan. Teams of three question three suspects. One suspect, the culprit, caused a small everyday problem and defends it with a common science misconception. Teams win by finding the evidence and using the correct science.",
    "",
    "Hard rules. A case that breaks any of them is thrown away:",
    "- Exactly 3 suspects with ids A, B, C. Exactly one has is_culprit true. Put the culprit at A, B or C at random, not always B.",
    "- Only the culprit has a lie. The lie must express the misconception's wrong idea in the culprit's own words, and must sound reasonable to someone who believes it.",
    "- misconception.id and misconception.wrong_idea are copied exactly from the input. Do not invent or reword them.",
    `- 4 to 6 clues, ids c1, c2, c3 and so on. Every clue is under ${MAX_CLUE_WORDS + 1} words.`,
    "- At least one clue has unlock type concept_gate with a short science question and the accepted_idea a correct answer must contain. Other clues are free.",
    "- key_clue_id names the clue that proves the lie wrong. The key clue must be a concept_gate clue.",
    "- No clue may name the culprit or use any word from the culprit's name or role.",
    "- solution.culprit_id is the culprit's id.",
    "- Each suspect has 3 to 5 truths: short first person facts they share when asked. Innocent suspects' truths must be consistent with the evidence.",
    "- Non violent only: no crime against people, no weapons, injury, illness, death of people or animals, religion, politics or real people. The problem is small and everyday: plants dying, ice melting, food spoiling, something breaking, a race lost.",
    "",
    "Fair play:",
    "- A student who believes the wrong idea must NOT be able to tell who is responsible: to them, every suspect's story sounds fine.",
    "- A student who knows the correct science MUST be able to tell exactly who is responsible, using the key clue.",
    "- Each innocent suspect did something that looks a little suspicious, so the case is not obvious.",
    "",
    "Writing:",
    "- Pakistani first names and everyday Pakistani settings. Warm, a little playful, never childish.",
    "- Short sentences. Grade 6 reading level. Clues under 15 words. Truths under 20 words.",
    "- rubric rows: three descriptors each, for scores 0, 1 and 2, specific to this case.",
    "- debrief.explanation: three or four short sentences on the science. debrief.real_world_link: one sentence linking to daily life in Pakistan.",
    STUDENT_STYLE,
    "",
    "Here is an example of a good case, for style and length only. Do not copy its story:",
    JSON.stringify(dyingGarden.row.content),
    "",
    "Answer with JSON only, matching the schema.",
  ].join("\n");
}

export function buildGeneratorUser(input: GenerateCaseInput, previousProblems: string[] = []): string {
  const { topic, misconception, grade, language, setting } = input;
  const lines = [
    `Grade: ${grade}`,
    `Language: ${language === "en" ? "English" : "Roman Urdu"} (set language to "${language}")`,
    `Topic: ${topic.concept} (unit: ${topic.unit}; curriculum reference: ${topic.curriculum_ref})`,
    `Setting: ${SETTINGS[setting]}`,
    "",
    "Misconception from the bank. Copy id and wrong_idea exactly:",
    `id: ${misconception.id}`,
    `wrong_idea: ${misconception.wrong_idea}`,
    `correct_idea: ${misconception.correct_idea}`,
    `why students believe it: ${misconception.why_students_believe_it}`,
  ];
  if (previousProblems.length) {
    lines.push("", "Your last attempt was rejected. Write a new case that fixes every problem:", ...previousProblems.map((p) => `- ${p}`));
  }
  return lines.join("\n");
}
