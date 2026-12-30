import type { SuspectId } from "@/lib/case/schema";
import type { TeamView } from "./view-types";

/**
 * Where a team stands, worked out from its TeamView only, so it is safe on
 * the client. It drives the "Next step" card and the evidence prompts in the
 * chat. Nothing here knows the culprit or the key clue: it only reads what
 * the team has already seen and done.
 */

/** Matches the server's question limit (LIMITS.questionChars). */
export const QUESTION_MAX = 200;

/** A locked clue the team opened, with the words they opened it with. */
export interface Evidence {
  clueId: string;
  clueText: string;
  /** The team's own answer to the science question. */
  idea: string;
}

export function evidenceOf(v: TeamView): Evidence[] {
  return v.case.clues.flatMap((c) =>
    c.state === "open" && v.gateAnswers[c.id] ? [{ clueId: c.id, clueText: c.text, idea: v.gateAnswers[c.id] }] : [],
  );
}

/** The suspect whose story broke under the evidence, if any. */
export function crackedSuspect(v: TeamView): SuspectId | null {
  const hit = (Object.keys(v.chats) as SuspectId[]).find((id) => v.chats[id].some((l) => l.from === "suspect" && l.cracked));
  return hit ?? null;
}

/** How many suspects the team has asked at least once. */
export function heardCount(v: TeamView): number {
  return v.case.suspects.filter((s) => v.chats[s.id].some((l) => l.from === "team")).length;
}

/** True when the team has put a piece of evidence to this suspect. */
export function confronted(v: TeamView, suspectId: SuspectId, evidence: Evidence[] = evidenceOf(v)): boolean {
  return v.chats[suspectId].some((l) => l.from === "team" && evidence.some((e) => l.text.includes(e.clueText)));
}

/**
 * The question that confronts a suspect with a clue and the science:
 * "{clue} {idea} How do you explain that?" The team's idea is cut at a word
 * boundary so the whole line fits the question limit.
 */
export function confrontLine(clueText: string, idea: string, ask: string, max = QUESTION_MAX): string {
  const clue = clueText.trim();
  const tail = ask.trim();
  let body = idea.replace(/\s+/g, " ").trim();
  if (body && !/[.!?]$/.test(body)) body += ".";
  const budget = max - clue.length - tail.length - 2;
  if (body.length > budget) {
    const cut = body.slice(0, Math.max(0, budget - 1));
    body = `${cut.slice(0, cut.lastIndexOf(" ") > 0 ? cut.lastIndexOf(" ") : cut.length).replace(/[,;:]$/, "")}.`;
  }
  return [clue, body, tail].filter((s) => s && s !== ".").join(" ");
}

export type NextStep =
  | { kind: "cracked"; suspectId: SuspectId }
  | { kind: "timeUp" }
  | { kind: "outOfQuestions" }
  | { kind: "ask" }
  | { kind: "more"; heard: number; total: number }
  | { kind: "confront" }
  | { kind: "gate" }
  | { kind: "accuse" };

/**
 * The one thing to do next, in the order a detective would work:
 * hear everyone, open the locked evidence, show it to each suspect with the
 * science, then accuse. A broken story, the clock or the question cap jump
 * straight to the accusation.
 */
export function nextStep(v: TeamView, timeUp: boolean): NextStep {
  const cracked = crackedSuspect(v);
  if (cracked) return { kind: "cracked", suspectId: cracked };
  if (timeUp) return { kind: "timeUp" };
  if (v.questionsLeft === 0) return { kind: "outOfQuestions" };

  const heard = heardCount(v);
  const total = v.case.suspects.length;
  if (heard === 0) return { kind: "ask" };
  if (heard < total) return { kind: "more", heard, total };

  const evidence = evidenceOf(v);
  if (evidence.length > 0 && !v.case.suspects.every((s) => confronted(v, s.id, evidence))) return { kind: "confront" };
  if (v.case.clues.some((c) => c.state === "locked")) return { kind: "gate" };
  return { kind: "accuse" };
}
