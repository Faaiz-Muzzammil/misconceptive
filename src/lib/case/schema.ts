import { z } from "zod";

/**
 * Case JSON schema (brief section 6). This is the contract between the case
 * generator, the auditor, the database and the game. Structural rules that
 * Zod can express live here; content rules (reading level, banned topics,
 * bank membership) live in `validate.ts`.
 */

export const SuspectId = z.enum(["A", "B", "C"]);
export type SuspectId = z.infer<typeof SuspectId>;

export const CaseLanguage = z.enum(["en", "roman_ur"]);
export type CaseLanguage = z.infer<typeof CaseLanguage>;

export const SettingHint = z.enum(["school", "bazaar", "village", "home"]);
export type SettingHint = z.infer<typeof SettingHint>;

const text = z.string().trim().min(1);

export const SuspectSchema = z.object({
  id: SuspectId,
  name: text,
  role: text,
  what_they_did: text,
  personality: text,
  is_culprit: z.boolean(),
  /** Only on the culprit. Must express the misconception's wrong idea. */
  lie: text.optional(),
  /** Facts the suspect shares when asked. */
  truths: z.array(text).min(2).max(8),
});
export type Suspect = z.infer<typeof SuspectSchema>;

export const ClueUnlockSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("free") }),
  z.object({
    type: z.literal("concept_gate"),
    /** Shown to students on the locked clue. */
    question: text,
    /** Server only. What a correct own words answer must contain. */
    accepted_idea: text,
  }),
]);
export type ClueUnlock = z.infer<typeof ClueUnlockSchema>;

export const ClueSchema = z.object({
  id: z.string().regex(/^c[1-9]$/, "Clue ids are c1 to c9"),
  text,
  linked_suspect_id: SuspectId.optional(),
  unlock: ClueUnlockSchema,
});
export type Clue = z.infer<typeof ClueSchema>;

const RubricRow = z.tuple([text, text, text]); // descriptors for scores 0, 1, 2

export const CaseSchema = z
  .object({
    title: text,
    hook: text,
    setting: text,
    language: CaseLanguage,
    concept: z.object({ name: text, one_line_truth: text }),
    misconception: z.object({ id: text, wrong_idea: text, correct_idea: text }),
    suspects: z.array(SuspectSchema).length(3),
    clues: z.array(ClueSchema).min(4).max(6),
    key_clue_id: text,
    solution: z.object({
      culprit_id: SuspectId,
      reasoning_chain: z.object({ clue: text, concept: text, conclusion: text }),
    }),
    debrief: z.object({ explanation: text, real_world_link: text }),
    rubric: z.object({ clue: RubricRow, concept: RubricRow, conclusion: RubricRow }),
  })
  .superRefine((c, ctx) => {
    const ids = c.suspects.map((s) => s.id);
    if (new Set(ids).size !== 3) {
      ctx.addIssue({ code: "custom", path: ["suspects"], message: "Suspect ids must be A, B and C, once each." });
    }

    const culprits = c.suspects.filter((s) => s.is_culprit);
    if (culprits.length !== 1) {
      ctx.addIssue({ code: "custom", path: ["suspects"], message: `Exactly one culprit required, found ${culprits.length}.` });
    }
    c.suspects.forEach((s, i) => {
      if (s.is_culprit && !s.lie) {
        ctx.addIssue({ code: "custom", path: ["suspects", i, "lie"], message: "The culprit must have a lie." });
      }
      if (!s.is_culprit && s.lie) {
        ctx.addIssue({ code: "custom", path: ["suspects", i, "lie"], message: "Only the culprit may have a lie." });
      }
    });

    if (culprits.length === 1 && c.solution.culprit_id !== culprits[0].id) {
      ctx.addIssue({ code: "custom", path: ["solution", "culprit_id"], message: "solution.culprit_id must match the culprit." });
    }

    const clueIds = c.clues.map((cl) => cl.id);
    if (new Set(clueIds).size !== clueIds.length) {
      ctx.addIssue({ code: "custom", path: ["clues"], message: "Clue ids must be unique." });
    }
    if (!c.clues.some((cl) => cl.unlock.type === "concept_gate")) {
      ctx.addIssue({ code: "custom", path: ["clues"], message: "At least one clue must be a concept gate." });
    }

    const key = c.clues.find((cl) => cl.id === c.key_clue_id);
    if (!key) {
      ctx.addIssue({ code: "custom", path: ["key_clue_id"], message: "key_clue_id must name an existing clue." });
    } else if (key.unlock.type !== "concept_gate") {
      ctx.addIssue({ code: "custom", path: ["key_clue_id"], message: "The key clue must be behind a concept gate." });
    }
  });

export type Case = z.infer<typeof CaseSchema>;
