import type { Case, SuspectId } from "./schema";

/**
 * The only case shape a student device ever receives while a case is live.
 * No culprit flag, no lie, no gate answers, no key clue id, no solution,
 * no debrief, no rubric, no misconception.
 */
export interface PublicSuspect {
  id: SuspectId;
  name: string;
  role: string;
  what_they_did: string;
  personality: string;
}

export type PublicClue =
  | { id: string; state: "open"; text: string; linked_suspect_id?: SuspectId }
  | { id: string; state: "locked"; gate_question: string };

export interface PublicCase {
  title: string;
  hook: string;
  setting: string;
  language: Case["language"];
  concept: { name: string };
  suspects: PublicSuspect[];
  clues: PublicClue[];
}

/**
 * @param unlockedClueIds gated clues this team has already opened.
 */
export function toPublicCase(c: Case, unlockedClueIds: readonly string[] = []): PublicCase {
  return {
    title: c.title,
    hook: c.hook,
    setting: c.setting,
    language: c.language,
    concept: { name: c.concept.name },
    suspects: c.suspects.map(({ id, name, role, what_they_did, personality }) => ({ id, name, role, what_they_did, personality })),
    clues: c.clues.map((cl): PublicClue => {
      const open = cl.unlock.type === "free" || unlockedClueIds.includes(cl.id);
      if (open) {
        return cl.linked_suspect_id
          ? { id: cl.id, state: "open", text: cl.text, linked_suspect_id: cl.linked_suspect_id }
          : { id: cl.id, state: "open", text: cl.text };
      }
      return { id: cl.id, state: "locked", gate_question: cl.unlock.type === "concept_gate" ? cl.unlock.question : "" };
    }),
  };
}

/** Revealed only after the case ends (result and debrief screens). */
export interface CaseReveal {
  culprit_id: SuspectId;
  lie: string;
  misconception: Case["misconception"];
  concept: Case["concept"];
  reasoning_chain: Case["solution"]["reasoning_chain"];
  debrief: Case["debrief"];
  key_clue_text: string;
}

export function toCaseReveal(c: Case): CaseReveal {
  const culprit = c.suspects.find((s) => s.is_culprit)!;
  return {
    culprit_id: culprit.id,
    lie: culprit.lie ?? "",
    misconception: c.misconception,
    concept: c.concept,
    reasoning_chain: c.solution.reasoning_chain,
    debrief: c.debrief,
    key_clue_text: c.clues.find((cl) => cl.id === c.key_clue_id)?.text ?? "",
  };
}
