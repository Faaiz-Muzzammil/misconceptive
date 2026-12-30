import "server-only";
import type { AccusationRow, EventPayloads, EventRow, GameEventInput, Member, SessionRow, TeamRow } from "@/lib/domain";
import { applyScoringCaps, isMisconceptionCaught, type RubricScores } from "@/lib/game/scoring";
import { getSeedCase } from "../cases";
import { fixtureClasses } from "./classes";

/**
 * Test fixtures: made up past sessions for checking the insights pages.
 * Loaded only when TEST_FIXTURES=true and never shown in the running app. It
 * is written as an event log, like real play, so every number is worked out
 * the same way. Never a claim about real students.
 */

type Tier = "strong" | "partial" | "guess" | "wrong" | "none";

interface TeamSpec {
  name: string;
  members: [string, string, string];
  /** One "answer reason" pair per question: "a1 b2 b2" is answer a with reason r1, and so on. */
  pre: string;
  post: string | null;
  /** Tries on the two locked clues. The last try opens the clue unless the number is negative. */
  c4: number;
  c5: number;
  questions: number;
  tier: Tier;
}

const SCORES: Record<Exclude<Tier, "none">, RubricScores> = {
  strong: { clue: 2, concept: 2, conclusion: 2 },
  partial: { clue: 1, concept: 1, conclusion: 1 },
  guess: { clue: 1, concept: 0, conclusion: 1 },
  wrong: { clue: 1, concept: 0, conclusion: 0 },
};

/** What teams typed, per case. */
const WORDS: Record<string, { wrong: Record<"c4" | "c5", string[]>; blamed: "A" | "C"; concept: string; strong: string; partial: string; guess: string; mistaken: string }> = {
  "the-dying-garden": {
    wrong: { c4: ["Good soil", "They take food from the soil"], c5: ["The roots", "The stem"] },
    blamed: "C",
    concept: "Photosynthesis",
    strong: "Only the covered plants turned yellow. The sheet blocked the light, so the leaves could not make food.",
    partial: "The sheet covered the plants and they need light to be healthy.",
    guess: "The neighbour was acting strange about the sheet in the garden.",
    mistaken: "The new soil had no food in it, so the plants got weak.",
  },
  "the-shawl-and-the-ice": {
    wrong: { c4: ["Wool makes heat", "It warms the kulfi"], c5: ["Cold to hot", "The cold goes out into the room"] },
    blamed: "A",
    concept: "Heat transfer",
    strong: "The wrapped tray melted the least. Wool slows heat coming in, so taking the shawl off let the kulfi melt.",
    partial: "The shawl was keeping the kulfi safe and he took it off.",
    guess: "The uncle talked too much and he touched the shawl.",
    mistaken: "The wool shawls made the trays hot, so the cousin melted them.",
  },
  "the-rooftop-drop": {
    wrong: { c4: ["Yes, the heavy one falls faster", "Yes, because it weighs more"], c5: ["Because it is light"] },
    blamed: "A",
    concept: "Gravity and falling objects",
    strong: "The times were the same for both balls. Gravity speeds up all objects at the same rate, so the board was wrong.",
    partial: "Both balls landed together, so the result on the board is not right.",
    guess: "The person at the table could not see the balls land.",
    mistaken: "The stopwatch must be broken because the cricket ball is heavier.",
  },
};

const G7 = fixtureClasses[0];
const G6 = fixtureClasses[1];
const G8 = fixtureClasses[2];

const HISTORY: { klass: (typeof fixtureClasses)[number]; slug: string; daysAgo: number; teams: TeamSpec[] }[] = [
  {
    klass: G7,
    slug: "the-dying-garden",
    daysAgo: 41,
    teams: [
      { name: "Falcons", members: ["Ayesha", "Bilal", "Sana"], pre: "a1 a1 a1", post: "b2 b2 a1", c4: 2, c5: 1, questions: 9, tier: "strong" },
      { name: "Markhors", members: ["Hira", "Usman", "Zoya"], pre: "a1 b2 a1", post: "a1 b2 a1", c4: 3, c5: 2, questions: 12, tier: "guess" },
      { name: "Comets", members: ["Danish", "Maham", "Ali"], pre: "a1 b2 b2", post: "b2 b2 a1", c4: 2, c5: 1, questions: 8, tier: "partial" },
      { name: "Owls", members: ["Noor", "Hamid", "Iqra"], pre: "c3 a1 a1", post: "a1 b2 a1", c4: -4, c5: 0, questions: 7, tier: "wrong" },
    ],
  },
  {
    klass: G6,
    slug: "the-shawl-and-the-ice",
    daysAgo: 36,
    teams: [
      { name: "Snow Leopards", members: ["Rida", "Saad", "Mina"], pre: "a1 a1 a1", post: "b2 b2 a1", c4: 2, c5: 2, questions: 10, tier: "strong" },
      { name: "Kites", members: ["Areeba", "Taha", "Laiba"], pre: "a1 a1 a1", post: "b3 b2 a1", c4: 3, c5: 3, questions: 12, tier: "guess" },
      { name: "Rockets", members: ["Haris", "Eman", "Zain"], pre: "a1 b2 a1", post: "a1 b2 a1", c4: -3, c5: 2, questions: 11, tier: "wrong" },
      { name: "Tigers", members: ["Fatima", "Omar", "Anaya"], pre: "a1 a1 c2", post: null, c4: 1, c5: 0, questions: 5, tier: "none" },
    ],
  },
  {
    klass: G8,
    slug: "the-rooftop-drop",
    daysAgo: 31,
    teams: [
      { name: "Orbit", members: ["Mustafa", "Hania", "Rayan"], pre: "a1 a1 a3", post: "c2 b2 b2", c4: 1, c5: 1, questions: 8, tier: "strong" },
      { name: "Meteors", members: ["Zara", "Ahmed", "Kinza"], pre: "a1 a1 c1", post: "c2 a1 c1", c4: 2, c5: 1, questions: 10, tier: "strong" },
      { name: "Eagles", members: ["Ibrahim", "Sara", "Hassan"], pre: "a1 b2 a3", post: "a1 b2 c1", c4: 3, c5: 2, questions: 12, tier: "guess" },
    ],
  },
  {
    klass: G7,
    slug: "the-shawl-and-the-ice",
    daysAgo: 20,
    teams: [
      { name: "Falcons", members: ["Ayesha", "Bilal", "Sana"], pre: "a1 b2 a1", post: "b2 b2 c2", c4: 1, c5: 1, questions: 7, tier: "strong" },
      { name: "Markhors", members: ["Hira", "Usman", "Zoya"], pre: "a1 a1 a1", post: "b2 b2 a1", c4: 2, c5: 2, questions: 10, tier: "partial" },
      { name: "Comets", members: ["Danish", "Maham", "Ali"], pre: "a1 b2 a1", post: "b2 b2 a1", c4: 1, c5: 2, questions: 9, tier: "strong" },
      { name: "Owls", members: ["Noor", "Hamid", "Iqra"], pre: "a1 a1 a1", post: "b3 b2 a1", c4: 3, c5: 2, questions: 12, tier: "guess" },
    ],
  },
  {
    klass: G6,
    slug: "the-dying-garden",
    daysAgo: 13,
    teams: [
      { name: "Snow Leopards", members: ["Rida", "Saad", "Mina"], pre: "a1 b2 a1", post: "b2 b2 b2", c4: 1, c5: 1, questions: 8, tier: "strong" },
      { name: "Kites", members: ["Areeba", "Taha", "Laiba"], pre: "a1 b2 a1", post: "b2 b2 a1", c4: 2, c5: 2, questions: 11, tier: "strong" },
      { name: "Rockets", members: ["Haris", "Eman", "Zain"], pre: "a1 a1 a1", post: "b2 b2 a1", c4: 2, c5: 1, questions: 10, tier: "partial" },
      { name: "Tigers", members: ["Fatima", "Omar", "Anaya"], pre: "c3 a1 a1", post: "a1 b2 a1", c4: 3, c5: -2, questions: 12, tier: "guess" },
    ],
  },
  {
    klass: G8,
    slug: "the-shawl-and-the-ice",
    daysAgo: 6,
    teams: [
      { name: "Orbit", members: ["Mustafa", "Hania", "Rayan"], pre: "b2 b2 a1", post: "b2 b2 c2", c4: 1, c5: 1, questions: 6, tier: "strong" },
      { name: "Meteors", members: ["Zara", "Ahmed", "Kinza"], pre: "a1 b2 a1", post: "b2 b2 c2", c4: 1, c5: 1, questions: 9, tier: "strong" },
      { name: "Eagles", members: ["Ibrahim", "Sara", "Hassan"], pre: "a1 b2 a1", post: "b2 b2 a1", c4: 2, c5: 2, questions: 11, tier: "strong" },
    ],
  },
];

const ROLES = ["detective", "analyst", "recorder"] as const;
const uuid = (group: string, n: number) => `00000000-0000-4000-${group}-${String(n).padStart(12, "0")}`;

export interface FixtureHistory {
  sessions: SessionRow[];
  teams: TeamRow[];
  events: Map<string, EventRow[]>;
  accusations: AccusationRow[];
}

/** Dates count back from `now`, so the sessions always look recent. */
export function buildFixtureHistory(now: Date): FixtureHistory {
  const out: FixtureHistory = { sessions: [], teams: [], events: new Map(), accusations: [] };
  let teamNo = 0;
  let eventNo = 0;

  HISTORY.forEach((h, i) => {
    const seed = getSeedCase(h.slug);
    if (!seed) throw new Error(`Fixture history names a case that does not exist: ${h.slug}`);
    const start = now.getTime() - h.daysAgo * 86_400_000;
    const at = (minutes: number) => new Date(start + minutes * 60_000).toISOString();
    const session: SessionRow = {
      id: uuid("a100", i + 1),
      case_id: seed.row.id,
      class_id: h.klass.id,
      status: "ended",
      settings: { timer_minutes: 25, max_questions: 12, max_accusations: 2, hints_on: true, pre_post_check_on: true },
      started_at: at(0),
      ended_at: at(30),
      paused_at: null,
      paused_ms: 0,
      report: null,
      created_at: at(0),
    };
    out.sessions.push(session);

    const words = WORDS[h.slug];
    const check = (phase: "pre" | "post", spec: string): EventPayloads["check_answered"] => {
      const ideas = new Set<string>();
      let answersRight = 0;
      let reasonsRight = 0;
      const answers = spec.split(" ").map((pair, q) => {
        const question = seed.check[q];
        const a = question.answers.find((o) => o.id === pair[0]);
        const r = question.reasons.find((o) => o.id === `r${pair[1]}`);
        if (!a || !r) throw new Error(`Fixture history has a bad check answer: ${h.slug} ${question.id} ${pair}`);
        if (a.correct) answersRight++;
        if (r.correct) reasonsRight++;
        for (const o of [a, r]) if (o.misconception_id) ideas.add(o.misconception_id);
        return { question_id: question.id, answer_id: a.id, reason_id: r.id };
      });
      return { phase, answers, correct_answers: answersRight, correct_reasons: reasonsRight, misconceptions: [...ideas] };
    };

    for (const spec of h.teams) {
      teamNo += 1;
      const members: Member[] = spec.members.map((nickname, m) => ({ nickname, role: ROLES[m] }));
      const team: TeamRow = {
        id: uuid("a200", teamNo),
        session_id: session.id,
        name: spec.name,
        members,
        resume_code: `TEAM${teamNo}`,
        score: 0,
        created_at: at(teamNo / 100),
      };
      out.teams.push(team);

      const log: EventRow[] = [];
      const add = (minute: number, e: GameEventInput) => {
        eventNo += 1;
        log.push({ ...e, id: uuid("a300", eventNo), team_id: team.id, created_at: at(minute) } as EventRow);
      };
      add(0, { type: "joined", payload: { members } });
      add(2, { type: "check_answered", payload: check("pre", spec.pre) });
      for (let q = 0; q < spec.questions; q++) {
        const suspect = (["A", "B", "C"] as const)[q % 3];
        const starters = seed.script.starters[suspect];
        add(3 + q, { type: "question_asked", payload: { suspect_id: suspect, text: starters[q % starters.length] } });
      }
      for (const clueId of ["c4", "c5"] as const) {
        const clue = seed.row.content.clues.find((c) => c.id === clueId);
        const tries = Math.abs(spec[clueId]);
        for (let n = 1; n <= tries; n++) {
          const opens = n === tries && spec[clueId] > 0;
          const answer = opens && clue?.unlock.type === "concept_gate" ? clue.unlock.accepted_idea : words.wrong[clueId][(n - 1) % words.wrong[clueId].length];
          add(16 + n / 10, { type: "gate_attempted", payload: { clue_id: clueId, answer, verdict: opens ? "correct" : "incorrect" } });
          if (opens) add(16 + n / 10, { type: "clue_unlocked", payload: { clue_id: clueId } });
        }
      }

      if (spec.tier !== "none") {
        const culprit = seed.row.content.solution.culprit_id;
        const correct = spec.tier !== "wrong";
        const suspect = correct ? culprit : words.blamed;
        const cited = spec.tier === "strong" ? ["c4"] : ["c3"];
        const concept = spec.tier === "strong" || spec.tier === "partial" ? words.concept : "";
        const explanation = spec.tier === "wrong" ? words.mistaken : words[spec.tier];
        const scores = applyScoringCaps(SCORES[spec.tier], { correctSuspect: correct, explanation, citedClueCount: cited.length, conceptNamed: concept });
        const caught = isMisconceptionCaught(scores, correct);
        const id = uuid("a400", teamNo);
        const feedback: { student: [string, string]; teacher: string } = {
          student: ["You used the clues.", "Link the clue to the science."],
          teacher: caught ? "Clear link from the clue to the science." : "Ask this team to explain the science out loud.",
        };
        // Each student's own pick before the team decides. The weaker the team, the more of them miss.
        const misses = { strong: 0, partial: 1, guess: 1, wrong: 2 }[spec.tier];
        spec.members.forEach((nickname, m) => {
          const right = m < spec.members.length - misses;
          add(24, {
            type: "individual_answer",
            payload: { accusation_id: id, nickname, suspect_id: right ? culprit : words.blamed, reason: right ? words.partial : m === 1 ? "" : words.mistaken },
          });
        });
        add(24, { type: "accusation", payload: { accusation_id: id, suspect_id: suspect, cited_clue_ids: cited, concept_named: concept, explanation, pasted: false } });
        add(24, {
          type: "graded",
          payload: { accusation_id: id, correct, scores, misconception_caught: caught, student_feedback: feedback.student, teacher_feedback: feedback.teacher },
        });
        out.accusations.push({
          id,
          team_id: team.id,
          suspect_id: suspect,
          cited_clue_ids: cited,
          concept_named: concept,
          explanation,
          scores,
          feedback,
          misconception_caught: caught,
          teacher_override: null,
          created_at: at(24),
        });
      }
      if (spec.post) add(28, { type: "check_answered", payload: check("post", spec.post) });
      out.events.set(team.id, log);
    }
  });
  return out;
}
