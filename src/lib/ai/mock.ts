import "server-only";
import { seedCases } from "@/data/cases";
import type { CaseScript, KeywordGroups } from "@/data/cases/types";
import type { Case } from "@/lib/case/schema";
import { applyScoringCaps, isMisconceptionCaught, type RubricScores } from "@/lib/game/scoring";
import { allGroupsMatch, countGroupsMatched, normalize, tokens } from "@/lib/text";
import { capWords, isMetaOrJailbreak } from "./guard";
import { AI_LIMITS } from "./models";
import type {
  AccusationInput,
  AiProvider,
  GateCheckInput,
  GateCheckResult,
  GenerateCaseInput,
  GradeResult,
  ReportInput,
  RegeneratePartInput,
  ReportSummary,
  SuspectReply,
  SuspectReplyInput,
} from "./provider";

/**
 * Deterministic mock AI for LOCAL_MODE (brief gap 12). Same input, same
 * output, no network. Seeded cases use their scripted CaseScript; any other
 * case falls back to a script derived from the case itself.
 */

export class MockUnavailableError extends Error {}

const STOPWORDS = new Set(
  "a an the and or but to of in on at by for with from is are was were be been do did does you your i me my we our they them it its this that what why how when where who which there here have has had not no so if then than very just about all any some".split(" "),
);

function contentWords(s: string): string[] {
  return tokens(s).filter((t) => t.length > 2 && !STOPWORDS.has(t));
}

function wordsToGroups(s: string): KeywordGroups {
  return contentWords(s)
    .filter((w) => w.length >= 5)
    .slice(0, 3)
    .map((w) => [w.slice(0, Math.max(5, w.length - 2))]);
}

/** Exposed for tests and for the dev seed page. */
export function scriptFor(c: Case): CaseScript {
  const seeded = seedCases.find((s) => s.row.content.title === c.title && s.row.content.language === c.language);
  if (seeded) return seeded.script;

  const key = c.clues.find((cl) => cl.id === c.key_clue_id);
  const gates: CaseScript["gates"] = {};
  c.clues.forEach((cl) => {
    if (cl.unlock.type === "concept_gate") {
      gates[cl.id] = { groups: wordsToGroups(cl.unlock.accepted_idea), nudge: "You are close. Use the science idea in your own words." };
    }
  });
  const say = (s: string) => ({ A: s, B: s, C: s });
  return {
    concept_keywords: wordsToGroups(c.concept.one_line_truth),
    key_clue_keywords: key ? wordsToGroups(key.text) : [],
    misconception_keywords: wordsToGroups(c.misconception.wrong_idea).slice(0, 1),
    crack_line: "Fine. You have the clue and the science. I was wrong, and I am sorry.",
    culprit_defence: c.suspects.find((s) => s.is_culprit)?.lie ?? "I did nothing wrong.",
    deflections: say("I do not know about that. Ask me about what happened."),
    nothing_more: say("I have told you everything I know."),
    starters: { A: ["What did you do that day?"], B: ["What did you do that day?"], C: ["What did you do that day?"] },
    gates,
  };
}

function pickTruth(truths: string[], question: string, alreadySaid: string[]): string | null {
  const q = new Set(contentWords(question));
  let best: { truth: string; score: number } | null = null;
  for (const t of truths) {
    if (alreadySaid.some((s) => s.includes(t))) continue;
    const score = contentWords(t).filter((w) => [...q].some((qw) => w.startsWith(qw.slice(0, 4)) || qw.startsWith(w.slice(0, 4)))).length;
    if (!best || score > best.score) best = { truth: t, score };
  }
  return best?.truth ?? null;
}

/**
 * Short spoken reactions so scripted replies read like a conversation rather
 * than a list of facts. Picked from the turn number, so replies stay
 * deterministic for tests.
 */
const OPENERS = ["", "Hmm.", "Okay.", "Let me think.", "Honestly?", "Sure.", "Right."];
const FOLLOW_UPS = ["", "", "Ask the others too.", "", "Anything else?", ""];

function converse(truth: string, turn: number, question: string): string {
  const opener = /^\s*(hi|hello|salam|assalam)/i.test(question) ? "Hello." : OPENERS[turn % OPENERS.length];
  const after = FOLLOW_UPS[turn % FOLLOW_UPS.length];
  return [opener, truth, after].filter(Boolean).join(" ");
}

const MOCK_PERSONALITIES = [
  "Calm and careful. Answers in short, polite sentences.",
  "Chatty and cheerful. Likes to tell the whole story.",
  "Proud and a little impatient. Hates being doubted.",
];

export const mockProvider: AiProvider = {
  name: "mock",

  async suspectReply({ caseContent, suspectId, question, history, unlockedClueIds }: SuspectReplyInput): Promise<SuspectReply> {
    const script = scriptFor(caseContent);
    const suspect = caseContent.suspects.find((s) => s.id === suspectId);
    if (!suspect) throw new Error(`Unknown suspect ${suspectId}`);

    if (isMetaOrJailbreak(question)) {
      return { text: script.deflections[suspectId], cracked: false, deflected: true };
    }

    if (suspect.is_culprit) {
      const lastTeamTurn = [...history].reverse().find((t) => t.from === "team")?.text ?? "";
      const pressing = `${lastTeamTurn} ${question}`;
      const keyOpen = unlockedClueIds.includes(caseContent.key_clue_id);
      if (keyOpen && allGroupsMatch(pressing, script.key_clue_keywords) && allGroupsMatch(pressing, script.concept_keywords)) {
        return { text: capWords(script.crack_line, AI_LIMITS.suspectReplyMaxWords), cracked: true, deflected: false };
      }
      const touchesScience =
        countGroupsMatched(question, script.concept_keywords) > 0 ||
        countGroupsMatched(question, script.misconception_keywords) > 0 ||
        countGroupsMatched(question, script.key_clue_keywords) > 1;
      if (touchesScience) {
        return { text: capWords(script.culprit_defence, AI_LIMITS.suspectReplyMaxWords), cracked: false, deflected: false };
      }
    }

    const said = history.filter((t) => t.from === "suspect").map((t) => t.text);
    const truth = pickTruth(suspect.truths, question, said);
    return {
      text: capWords(truth ? converse(truth, said.length, question) : script.nothing_more[suspectId], AI_LIMITS.suspectReplyMaxWords),
      cracked: false,
      deflected: false,
    };
  },

  async checkGate({ caseContent, clueId, answer }: GateCheckInput): Promise<GateCheckResult> {
    const clue = caseContent.clues.find((c) => c.id === clueId);
    if (!clue || clue.unlock.type !== "concept_gate") throw new Error(`Clue ${clueId} has no gate`);
    const script = scriptFor(caseContent);
    const gate = script.gates[clueId];
    if (!gate || normalize(answer).length < 3) {
      return { verdict: "incorrect", nudge: "Write the science idea in your own words." };
    }
    const hits = countGroupsMatched(answer, gate.groups);
    if (hits === gate.groups.length) return { verdict: "correct" };
    if (hits > 0) return { verdict: "partial", nudge: gate.nudge };
    return { verdict: "incorrect", nudge: "Not yet. Read the clues again and think about the science." };
  },

  async gradeAccusation(input: AccusationInput): Promise<GradeResult> {
    const c = input.caseContent;
    const script = scriptFor(c);
    const culprit = c.suspects.find((s) => s.is_culprit)!;
    const correct = input.suspectId === culprit.id;
    const reasoning = `${input.conceptNamed} ${input.explanation}`;

    const clue = input.citedClueIds.includes(c.key_clue_id) ? 2 : input.citedClueIds.length > 0 ? 1 : 0;
    const conceptHits = countGroupsMatched(reasoning, script.concept_keywords);
    const concept = conceptHits === script.concept_keywords.length && conceptHits > 0 ? 2 : conceptHits > 0 ? 1 : 0;
    const linksClue = countGroupsMatched(input.explanation, script.key_clue_keywords) > 0;
    const conclusion = correct ? (linksClue ? 2 : 1) : 0;

    const scores: RubricScores = applyScoringCaps(
      { clue, concept, conclusion } as RubricScores,
      { correctSuspect: correct, explanation: input.explanation, citedClueCount: input.citedClueIds.length, conceptNamed: input.conceptNamed },
    );
    const caught = isMisconceptionCaught(scores, correct);

    const student_feedback: [string, string] = correct
      ? caught
        ? ["You caught the lie with real science.", `${c.concept.one_line_truth}`]
        : ["Right suspect, but your reasoning needs more.", "Link the key clue to the science idea in your own words."]
      : ["Not quite. That suspect told the truth.", "Look for the clue that only makes sense with the science idea."];

    const teacher_feedback = caught
      ? `Caught the misconception: ${c.misconception.wrong_idea}`
      : correct
        ? `Right suspect, weak reasoning (${scores.clue + scores.concept + scores.conclusion}/6). Check the concept: ${c.concept.name}.`
        : `Accused an innocent suspect. The idea "${c.misconception.wrong_idea}" may still be held.`;

    return { scores, misconception_caught: caught, student_feedback, teacher_feedback };
  },

  async generateCase({ misconception, language }: GenerateCaseInput): Promise<unknown> {
    const seeded = seedCases.find((s) => s.row.misconception_id === misconception.id && s.row.content.language === language);
    if (!seeded) {
      throw new MockUnavailableError("The scripted AI only has the three seeded cases. Add an API key to generate new ones.");
    }
    return structuredClone(seeded.row.content);
  },

  /**
   * Scripted rewrite: gives a suspect a new manner and reorders their truths, so
   * the builder flow works offline. Clue rewrites need a real model.
   */
  async regeneratePart({ caseContent, part }: RegeneratePartInput): Promise<unknown> {
    if (part.kind === "clue") {
      throw new MockUnavailableError("The scripted AI cannot rewrite clues. Add an API key, or edit the clue by hand.");
    }
    const next = structuredClone(caseContent);
    const s = next.suspects.find((x) => x.id === part.id);
    if (!s) throw new Error(`Unknown suspect ${part.id}`);
    const at = MOCK_PERSONALITIES.indexOf(s.personality);
    s.personality = MOCK_PERSONALITIES[(at + 1) % MOCK_PERSONALITIES.length];
    s.truths = [...s.truths.slice(1), s.truths[0]];
    return next;
  },

  async auditCase(caseContent: Case) {
    const culprit = caseContent.suspects.find((s) => s.is_culprit)!;
    return {
      passed: true,
      believer: {
        identified_unique_culprit: false,
        picked: null,
        reasoning: `I believe "${caseContent.misconception.wrong_idea}" so ${culprit.name}'s story sounds true. Nobody stands out.`,
      },
      knower: {
        identified_unique_culprit: true,
        picked: culprit.id,
        reasoning: caseContent.solution.reasoning_chain.conclusion,
      },
    };
  },

  async writeReport({ caseTitle, misconception, teams }: ReportInput): Promise<ReportSummary> {
    const caught = teams.filter((t) => t.misconception_caught).length;
    const needHelp = teams.filter((t) => !t.misconception_caught).map((t) => t.name);
    return {
      summary: `${caught} of ${teams.length} teams caught the idea "${misconception.wrong_idea}" in ${caseTitle}.`,
      teams_needing_help: needHelp,
      reteach: [
        `Ask the class: ${misconception.probe_question}`,
        `Show why it feels true: ${misconception.why_students_believe_it}`,
        `Then state the science: ${misconception.correct_idea}`,
      ],
    };
  },
};
