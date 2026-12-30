import { z } from "zod";
import type { Case } from "@/lib/case/schema";
import { stableShuffle } from "./shared";

/**
 * Case audit (brief section 6). Two independent students read the same
 * dossier: everything a team could ever see, with no hint of who is guilty.
 *
 * - The believer holds the misconception. They must NOT be able to single
 *   out the culprit, or the case can be solved without learning the science.
 * - The knower holds the correct idea. They MUST single out the culprit, or
 *   the case is unfair.
 */
export const VERSION = "audit@1";

export const AuditOutput = z.object({
  picked: z.enum(["A", "B", "C", "none"]).describe("The one suspect you are sure is responsible, or none."),
  identified_unique_culprit: z.boolean().describe("True only if the evidence points to exactly one suspect."),
  reasoning: z.string().describe("Two or three sentences."),
});
export type AuditOutput = z.infer<typeof AuditOutput>;

export type Persona = "believer" | "knower";

/** What a team could see by the end of the case. No culprit flag, no labels on the lie. */
export function buildDossier(c: Case): string {
  const suspects = c.suspects.map((s) => {
    const said = stableShuffle([...s.truths, ...(s.lie ? [s.lie] : [])], `${c.title}:${s.id}`);
    return [`Suspect ${s.id}: ${s.name}, ${s.role}. ${s.what_they_did}`, ...said.map((t) => `  says: "${t}"`)].join("\n");
  });
  const clues = c.clues.map((cl) => `- ${cl.text}`);
  return [`Case: ${c.title}`, c.hook, `Setting: ${c.setting}`, "", ...suspects, "", "Evidence found:", ...clues].join("\n");
}

export function buildAuditSystem(c: Case, persona: Persona): string {
  const belief =
    persona === "believer"
      ? `You are a 12 year old student. You firmly believe this: "${c.misconception.wrong_idea}" You have never learned anything that contradicts it, and you reason only from that belief.`
      : `You are a 12 year old student who understands the science well: "${c.misconception.correct_idea}"`;
  return [
    belief,
    "",
    "Read the case below. Decide whether the evidence points to exactly one suspect being responsible for the problem.",
    "Use only the evidence and what you believe about the science. Do not guess from who sounds suspicious, from names, or from how the case is written.",
    "If two or more suspects remain equally possible, or none, pick none and set identified_unique_culprit to false.",
    "Answer with JSON only, matching the schema.",
  ].join("\n");
}

export function buildAuditUser(c: Case): string {
  return buildDossier(c);
}
