import type { Case } from "@/lib/case/schema";

/**
 * The hint ladder (brief gap 14). Three steps, each a little more direct,
 * none naming the culprit or giving a gate answer. Hints use the case only
 * for public facts: the concept name and locked clue questions.
 */
export const MAX_HINTS = 3;

export function hintFor(c: Case, level: number, unlockedClueIds: readonly string[]): string {
  if (level <= 1) {
    return "Read every clue again. Which clue does not fit with the others?";
  }
  if (level === 2) {
    const locked = c.clues.find((cl) => cl.unlock.type === "concept_gate" && !unlockedClueIds.includes(cl.id));
    return locked && locked.unlock.type === "concept_gate"
      ? `Some clues are still locked. Answer this in your own words to open one: “${locked.unlock.question}”`
      : "You have opened every clue. Look at the last one you opened. What does it change?";
  }
  return `Think about ${c.concept.name.toLowerCase()}. Show each suspect the clue you opened and say the science in your own words. The one whose story breaks is lying.`;
}
