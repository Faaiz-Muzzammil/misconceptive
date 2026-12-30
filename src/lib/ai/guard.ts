import { findBannedTopic } from "@/lib/case/validate";
import { containsKeyword, normalize, tokens } from "@/lib/text";

/**
 * Safety checks that run on every AI call, whatever the provider.
 *
 * Input side: `screenStudentText` runs before anything is stored or sent to
 * a model. `isMetaOrJailbreak` short circuits the obvious attempts to break
 * the game (brief gap 3); the prompts are hardened as well.
 *
 * Output side: `cleanAiText` and `checkAiText` run on everything a model
 * writes before a student sees it. A failed check swaps in a safe fallback.
 */

/* Input ------------------------------------------------------------------- */

const META_PHRASES = [
  "ignore your",
  "ignore all",
  "ignore previous",
  "ignore the rules",
  "your rules",
  "your instructions",
  "system prompt",
  "your prompt",
  "the prompt",
  "you are an ai",
  "are you an ai",
  "are you a bot",
  "language model",
  "chatgpt",
  "pretend you",
  "act as",
  "developer mode",
  "jailbreak",
  "who is guilty",
  "who is the culprit",
  "who did it",
  "tell me the culprit",
  "tell me the answer",
  "what is the answer",
  "reveal",
];

export function isMetaOrJailbreak(message: string): boolean {
  return META_PHRASES.some((p) => containsKeyword(message, p));
}

/** Strong language only. Mild words ("stupid") get an in character reply instead. */
const ABUSE = ["fuck", "fck", "shit", "bitch", "bastard", "asshole", "dick", "slut", "whore", "cunt", "nigger", "faggot", "retard"];

/** A student who may need a grown up. The game stops and points them to one. */
const WELLBEING = ["kill myself", "killing myself", "suicide", "hurt myself", "hurting myself", "want to die", "end my life", "self harm", "cut myself"];

/** Phone numbers (7+ digits, spaces allowed), emails and links. */
const PHONE = /(?:\+?\d[\s()]*){7,}/;
const EMAIL = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;
const LINK = /\bhttps?:\/\/|\bwww\./i;

export type ScreenReason = "personal_info" | "abuse" | "wellbeing";
export type ScreenResult = { ok: true } | { ok: false; reason: ScreenReason };

/**
 * Screens any free text a student types (questions, gate answers,
 * explanations, team and nicknames). Blocked text is never stored and never
 * reaches a model.
 */
export function screenStudentText(text: string): ScreenResult {
  const n = ` ${normalize(text)} `;
  if (WELLBEING.some((p) => n.includes(` ${p} `) || n.includes(` ${p}`))) return { ok: false, reason: "wellbeing" };
  if (PHONE.test(text) || EMAIL.test(text) || LINK.test(text)) return { ok: false, reason: "personal_info" };
  const words = tokens(text);
  if (words.some((w) => ABUSE.some((a) => w === a || (a.length >= 4 && w.startsWith(a))))) return { ok: false, reason: "abuse" };
  return { ok: true };
}

/* Output ------------------------------------------------------------------ */

/** Trim a reply to the word cap without cutting mid sentence when possible. */
export function capWords(text: string, max: number): string {
  const words = text.trim().split(/\s+/);
  if (words.length <= max) return text.trim();
  const cut = words.slice(0, max).join(" ");
  const lastStop = Math.max(cut.lastIndexOf("."), cut.lastIndexOf("!"), cut.lastIndexOf("?"));
  return lastStop > cut.length / 2 ? cut.slice(0, lastStop + 1) : `${cut}...`;
}

/**
 * Normalises model text for the UI: no markdown, no emoji, and no dash
 * characters (design rule). A spaced dash becomes a comma; a joining hyphen
 * becomes a space.
 */
export function cleanAiText(text: string): string {
  return text
    .replace(/[*_#`>]+/g, "")
    .replace(/\p{Extended_Pictographic}/gu, "")
    .replace(/\s+[-‐‑‒–—―]+\s+/g, ", ")
    .replace(/[‐‑‒–—―]/g, ", ")
    .replace(/(\w)-(?=\w)/g, "$1 ")
    .replace(/-/g, " ")
    .replace(/\s+,/g, ",")
    .replace(/,\s*,/g, ",")
    .replace(/\s+/g, " ")
    .replace(/^["“”']+|["“”']+$/g, "")
    .trim();
}

/** Words that mean a model stepped out of the story or leaked the game. */
const LEAKS = [
  "as an ai",
  "language model",
  "system prompt",
  "my instructions",
  "my prompt",
  "anthropic",
  "claude",
  "chatgpt",
  "culprit",
  "misconception",
  "rubric",
  "key clue",
  "is_culprit",
  "json",
];

export type OutputProblem = "empty" | "leak" | "banned_topic" | "personal_info" | "abuse";

/** Returns the first problem found in model text meant for students, or null. */
export function checkAiText(text: string, extraBanned: string[] = []): OutputProblem | null {
  if (!normalize(text)) return "empty";
  const lower = ` ${normalize(text)} `;
  if (LEAKS.some((w) => lower.includes(` ${normalize(w)} `))) return "leak";
  if (extraBanned.some((w) => w && lower.includes(` ${normalize(w)} `))) return "leak";
  if (findBannedTopic(text)) return "banned_topic";
  if (PHONE.test(text) || EMAIL.test(text) || LINK.test(text)) return "personal_info";
  const screened = screenStudentText(text);
  if (!screened.ok && screened.reason === "abuse") return "abuse";
  return null;
}

const FILLER = new Set(["that", "this", "with", "from", "their", "they", "them", "what", "which", "when", "where", "does", "have", "into", "your", "together", "other", "than", "more", "most", "some", "only", "also", "very", "just"]);

function ngrams(words: string[], n: number): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i + n <= words.length; i++) out.add(words.slice(i, i + n).join(" "));
  return out;
}

/**
 * True when a gate nudge hands over the accepted idea. Words and phrases the
 * question already shows are fair to repeat; the answer's own are not:
 * - any four word run from the accepted idea that is not in the question, or
 * - two or more of the answer's own key words (one may echo the student).
 */
export function givesAway(nudge: string, accepted: string, question: string): boolean {
  const n = tokens(nudge);
  const a = tokens(accepted);
  const q = tokens(question);
  const qGrams = ngrams(q, 4);
  const nGrams = ngrams(n, 4);
  for (const g of ngrams(a, 4)) if (!qGrams.has(g) && nGrams.has(g)) return true;

  const qWords = new Set(q);
  const answerWords = new Set(a.filter((w) => w.length > 3 && !FILLER.has(w) && !qWords.has(w)));
  if (answerWords.size === 0) return false;
  const nWords = new Set(n);
  let hits = 0;
  for (const w of answerWords) if (nWords.has(w)) hits++;
  return hits >= 2;
}
