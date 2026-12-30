import type { Misconception } from "@/lib/domain";
import { containsKeyword, sentences, wordCount } from "@/lib/text";
import { type Case, CaseSchema } from "./schema";

/**
 * Code level case validation (brief section 6). Runs after Zod parsing and
 * before the AI audit. Errors block publishing; warnings are shown to the
 * teacher in the case builder.
 */

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  data?: Case;
}

export const MAX_CLUE_WORDS = 14; // "under 15 words per clue"
export const MAX_SENTENCE_WORDS = 20;

/**
 * Banned topics: violence, weapons, injury, religion. Matched on word
 * starts, so "skill" never trips "kill". Real people are caught by the
 * denylist below plus the AI audit.
 */
const BANNED: Record<string, string[]> = {
  violence: ["murder", "kill", "attack", "fight", "punch", "kidnap", "assault", "beat up", "hostage", "revenge"],
  weapons: ["gun", "knife", "knives", "weapon", "bomb", "pistol", "rifle", "sword", "explosive", "poison"],
  injury: ["injur", "blood", "wound", "bleed", "broken bone", "hospital", "corpse", "dead body"],
  religion: ["allah", "god", "prayer", "namaz", "mosque", "masjid", "church", "temple", "quran", "bible", "religio", "eid", "ramzan", "ramadan", "diwali", "christmas"],
};

/** First banned topic word found in `text`, or null. Shared with the AI output check. */
export function findBannedTopic(text: string): { topic: string; word: string } | null {
  for (const [topic, words] of Object.entries(BANNED)) {
    const hit = words.find((w) => (w.includes(" ") ? text.toLowerCase().includes(w) : new RegExp(`\\b${w}`, "i").test(text)));
    if (hit) return { topic, word: hit };
  }
  return null;
}

/** Small denylist of public figures. The AI audit is the main real people check. */
const REAL_PEOPLE = ["imran khan", "nawaz sharif", "malala", "quaid", "jinnah", "allama iqbal", "einstein", "newton", "babar azam", "shahid afridi"];

function studentFacingStrings(c: Case): { path: string; text: string }[] {
  const out: { path: string; text: string }[] = [
    { path: "title", text: c.title },
    { path: "hook", text: c.hook },
    { path: "setting", text: c.setting },
    { path: "concept.one_line_truth", text: c.concept.one_line_truth },
    { path: "debrief.explanation", text: c.debrief.explanation },
    { path: "debrief.real_world_link", text: c.debrief.real_world_link },
  ];
  c.suspects.forEach((s) => {
    out.push({ path: `suspect ${s.id} name`, text: s.name });
    out.push({ path: `suspect ${s.id} role`, text: s.role });
    out.push({ path: `suspect ${s.id} what_they_did`, text: s.what_they_did });
    out.push({ path: `suspect ${s.id} personality`, text: s.personality });
    if (s.lie) out.push({ path: `suspect ${s.id} lie`, text: s.lie });
    s.truths.forEach((t, i) => out.push({ path: `suspect ${s.id} truth ${i + 1}`, text: t }));
  });
  c.clues.forEach((cl) => {
    out.push({ path: `clue ${cl.id}`, text: cl.text });
    if (cl.unlock.type === "concept_gate") out.push({ path: `clue ${cl.id} gate question`, text: cl.unlock.question });
  });
  return out;
}

/** Words in a culprit's name or role that would give them away in a clue. */
function identifyingWords(name: string, role: string): string[] {
  const generic = new Set(["the", "a", "an", "mr", "mrs", "ms", "miss", "uncle", "aunt", "auntie", "nani", "dadi", "of", "and"]);
  return [...name.split(/\s+/), ...role.split(/\s+/)]
    .map((w) => w.toLowerCase().replace(/[^a-z]/g, ""))
    .filter((w) => w.length >= 3 && !generic.has(w));
}

export function validateCaseContent(c: Case, bank: Misconception[]): Omit<ValidationResult, "data"> {
  const errors: string[] = [];
  const warnings: string[] = [];

  // Misconception must come from the bank, unchanged.
  const fromBank = bank.find((m) => m.id === c.misconception.id);
  if (!fromBank) {
    errors.push(`Misconception "${c.misconception.id}" is not in the bank. Pick one from the bank.`);
  } else if (fromBank.wrong_idea.trim() !== c.misconception.wrong_idea.trim()) {
    errors.push("misconception.wrong_idea must match the bank entry word for word.");
  }

  // No clue names the culprit.
  const culprit = c.suspects.find((s) => s.is_culprit);
  if (culprit) {
    const giveaways = identifyingWords(culprit.name, culprit.role);
    c.clues.forEach((cl) => {
      const hit = giveaways.find((w) => containsKeyword(cl.text, w));
      if (hit) errors.push(`Clue ${cl.id} names the culprit ("${hit}").`);
    });
    if (culprit.lie && !c.clues.some((cl) => cl.id === c.key_clue_id)) {
      errors.push("The key clue that disproves the lie is missing.");
    }
  }

  // Reading level.
  c.clues.forEach((cl) => {
    const n = wordCount(cl.text);
    if (n > MAX_CLUE_WORDS) errors.push(`Clue ${cl.id} has ${n} words. Keep clues under 15 words.`);
  });
  studentFacingStrings(c).forEach(({ path, text }) => {
    sentences(text).forEach((s) => {
      const n = wordCount(s);
      if (n > MAX_SENTENCE_WORDS) warnings.push(`${path}: a sentence has ${n} words. Aim for ${MAX_SENTENCE_WORDS} or fewer.`);
    });
  });

  // Banned topics and real people.
  const all = studentFacingStrings(c);
  for (const { path, text } of all) {
    const hit = findBannedTopic(text);
    if (hit) errors.push(`${path} mentions ${hit.topic} ("${hit.word}"). Cases must stay non violent and secular.`);
  }
  for (const { path, text } of all) {
    const hit = REAL_PEOPLE.find((p) => text.toLowerCase().includes(p));
    if (hit) errors.push(`${path} names a real person ("${hit}").`);
  }

  return { ok: errors.length === 0, errors, warnings };
}

/** Full pipeline: Zod structure, then content rules. Accepts unknown input from the AI. */
export function validateCase(input: unknown, bank: Misconception[]): ValidationResult {
  const parsed = CaseSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map((i) => `${i.path.join(".") || "case"}: ${i.message}`),
      warnings: [],
    };
  }
  const content = validateCaseContent(parsed.data, bank);
  return { ...content, data: content.ok ? parsed.data : undefined };
}
