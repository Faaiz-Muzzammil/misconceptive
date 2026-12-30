import { beforeEach, describe, expect, it } from "vitest";
import { getSeedCase, seedChecks } from "@/data/cases";
import { fixtureClasses } from "@/data/fixtures/classes";
import { buildFixtureHistory } from "@/data/fixtures/history";
import { misconceptions } from "@/data/bank";
import { mockProvider } from "@/lib/ai/mock";
import { memoryRepository, resetMemoryStore } from "@/lib/db/memory";
import { LOCAL_TEACHER_ID } from "./local";
import type { ClassRow, EventRow, GameEventInput, SessionRow, TeamRow } from "@/lib/domain";
import { buildInsights, type PlayedSession } from "./insights";
import { createClass, getInsights, overrideGrade, TeacherError, type TeacherDeps } from "./service";

const garden = getSeedCase("the-dying-garden")!.row;
const SOIL = "photo_food_from_soil";
const FERT = "photo_fertiliser_is_food";
const klass: ClassRow = { id: "k1", teacher_id: "t", name: "7 Blue", grade: 7, join_code: "AAAAAA" };

/** One finished garden session. Each team is its list of events. */
function world(teams: Record<string, GameEventInput[]>, opts: { checks?: boolean } = {}) {
  const session = {
    id: "s1",
    case_id: garden.id,
    class_id: klass.id,
    status: "ended",
    settings: { timer_minutes: 25, max_questions: 12, max_accusations: 2, hints_on: true, pre_post_check_on: true },
    created_at: "2026-12-01T09:00:00.000Z",
  } as SessionRow;
  const rows = Object.keys(teams).map((name) => ({ id: name, session_id: "s1", name, members: [], created_at: session.created_at }) as unknown as TeamRow);
  const events = Object.entries(teams).flatMap(([id, log]) => log.map((e, i) => ({ ...e, id: `${id}${i}`, team_id: id, created_at: `2026-12-01T09:00:${String(i).padStart(2, "0")}.000Z` }) as EventRow));
  const played: PlayedSession = { session, klass, caseRow: garden, teams: rows, checks: opts.checks === false ? [] : seedChecks.filter((c) => c.case_id === garden.id) };
  return buildInsights({ played: [played], events, accusations: [], bank: misconceptions });
}

const check = (phase: "pre" | "post", ideas: string[], score = 3): GameEventInput => ({
  type: "check_answered",
  payload: { phase, answers: [], correct_answers: score, correct_reasons: score, misconceptions: ideas },
});
const accuse = (id: string, correct: boolean, caught: boolean, concept: 0 | 1 | 2 = caught ? 2 : 0): GameEventInput[] => [
  { type: "accusation", payload: { accusation_id: id, suspect_id: correct ? "B" : "A", cited_clue_ids: ["c4"], concept_named: "", explanation: "x", pasted: false } },
  { type: "graded", payload: { accusation_id: id, correct, scores: { clue: 2, concept, conclusion: correct ? 2 : 0 }, misconception_caught: caught, student_feedback: ["", ""], teacher_feedback: "" } },
];
const gate = (answer: string, ok: boolean): GameEventInput => ({ type: "gate_attempted", payload: { clue_id: "c4", answer, verdict: ok ? "correct" : "incorrect" } });
const ideaOf = (d: ReturnType<typeof world>, id: string) => d.ideas.find((i) => i.id === id);

describe("which teams still show an idea", () => {
  it("trusts the last check over the accusation, and the accusation over the warm up", () => {
    const d = world({
      lastCheckSaysYes: [check("pre", []), ...accuse("a", true, true), check("post", [SOIL])],
      lastCheckSaysNo: [check("pre", [SOIL]), ...accuse("b", true, false), check("post", [])],
      caughtNoLastCheck: [check("pre", [SOIL]), ...accuse("c", true, true)],
      missedNoLastCheck: [check("pre", []), ...accuse("d", false, false)],
      warmUpOnly: [check("pre", [SOIL])],
      nothingAtAll: [],
    });
    expect(ideaOf(d, SOIL)).toMatchObject({ seen: 5, open: 3, inCase: { teams: 6, accused: 4, caught: 2 }, checks: { paired: 2, before: 1, after: 1 } });
  });

  it("with checks off, only the accusation is evidence and check only ideas do not appear", () => {
    const d = world({ a: accuse("a", true, true), b: accuse("b", false, false), c: [] }, { checks: false });
    expect(ideaOf(d, SOIL)).toMatchObject({ seen: 2, open: 1, checks: null });
    expect(ideaOf(d, FERT)).toBeUndefined();
    expect(d.shift).toBeNull();
  });

  it("puts the most common idea first and names it as the next step", () => {
    const d = world({ a: [check("post", [FERT])], b: [check("post", [FERT, SOIL])], c: [check("post", [FERT])], d: [check("post", [])] });
    expect(d.ideas.map((i) => [i.id, i.open, i.seen])).toEqual([[FERT, 3, 4], [SOIL, 1, 4]]);
    expect(d.next[0]).toMatchObject({ kind: "idea", idea: { id: FERT } });
  });

  it("suggests nothing when no idea is left", () => {
    expect(world({ a: [check("post", [])], b: [check("post", [])] }).next).toEqual([]);
  });
});

describe("reasoning, checks and locked clues", () => {
  it("separates finding the person from knowing the science", () => {
    const d = world({ a: accuse("a", true, true), b: accuse("b", true, false), c: accuse("c", false, false), d: [] });
    expect(d).toMatchObject({ teams: 4, accused: 3, solved: 2, caught: 1, guessed: 1 });
    expect(d.rubric).toEqual({ clue: 2, concept: 0.7, conclusion: 1.3, teams: 3 });
    expect(d.next.find((n) => n.kind === "reasoning")).toEqual({ kind: "reasoning", part: "concept", guessed: 1, solved: 2 });
  });

  it("compares check scores only for teams that did both", () => {
    const d = world({ a: [check("pre", [], 1), check("post", [], 3)], b: [check("pre", [], 0)] });
    expect(d.shift).toEqual({ paired: 1, before: 33, after: 100 });
  });

  it("counts tries per question and lists wrong answers once, newest first", () => {
    const d = world({ a: [gate("sunlight", true)], b: [gate("Soil", false), gate("soil", false), gate("water", false)], c: [gate("soil", false), gate("light", true)] });
    expect(d.gates).toHaveLength(1);
    expect(d.gates[0]).toMatchObject({ tried: 3, opened: 2, firstTry: 1, avgTries: 2 });
    expect(d.gates[0].wrongAnswers.map((a) => a.toLowerCase())).toEqual(["water", "soil"]);
    expect(d.next.map((n) => n.kind)).toContain("gate");
  });

  it("ties each question to its idea and puts the plan in teaching order", () => {
    const log = (id: string) => [gate("soil", false), gate("light", true), ...accuse(id, true, false)];
    const d = world({ a: log("a"), b: log("b"), c: log("c") });
    expect(d.gates[0]).toMatchObject({ misconceptionId: SOIL, topicId: garden.topic_id });
    expect(d.next.map((n) => n.kind)).toEqual(["idea", "gate", "reasoning"]);
  });

  it("ignores sessions nobody joined", () => {
    expect(world({})).toMatchObject({ sessions: 0, teams: 0, ideas: [], timeline: [], classes: [], next: [] });
  });
});

describe("getInsights", () => {
  const deps: TeacherDeps = { repo: memoryRepository, ai: mockProvider, now: () => new Date() };
  const OTHER = "00000000-0000-4000-a000-0000000000ff";
  beforeEach(resetMemoryStore);

  it("adds up the past sessions, and the classes add up to the total", async () => {
    const { data, running } = await getInsights(LOCAL_TEACHER_ID, {}, deps);
    const history = buildFixtureHistory(new Date());
    expect(data.sessions).toBe(history.sessions.length);
    expect(data.teams).toBe(history.teams.length);
    expect(running).toBe(fixtureClasses.length);
    expect(data.classes.reduce((n, k) => n + k.teams, 0)).toBe(data.teams);
    expect(data.classes.reduce((n, k) => n + k.caught, 0)).toBe(data.caught);
    expect(data.timeline.map((s) => s.createdAt)).toEqual([...data.timeline.map((s) => s.createdAt)].sort());
  });

  it("splits every idea by class, most in need first, and keeps the plan to one topic", async () => {
    const { data } = await getInsights(LOCAL_TEACHER_ID, {}, deps);
    for (const i of data.ideas) {
      expect(i.classes.reduce((n, k) => n + k.seen, 0)).toBe(i.seen);
      expect(i.classes.reduce((n, k) => n + k.open, 0)).toBe(i.open);
    }
    const idea = data.next.find((n) => n.kind === "idea")!.idea;
    const step = data.next.find((n) => n.kind === "gate");
    if (step) expect(step.gate.topicId).toBe(idea.topicId);
  });

  it("narrows to one class, one topic and a shorter period", async () => {
    const one = await getInsights(LOCAL_TEACHER_ID, { classId: fixtureClasses[0].id }, deps);
    expect(one.klass).toMatchObject({ id: fixtureClasses[0].id, activeStatus: "live" });
    expect(new Set(one.data.timeline.map((s) => s.classId))).toEqual(new Set([fixtureClasses[0].id]));

    const heat = await getInsights(LOCAL_TEACHER_ID, { topicId: "heat_transfer" }, deps);
    expect(heat.data.ideas.length).toBeGreaterThan(0);
    expect(heat.data.ideas.every((i) => i.topicId === "heat_transfer")).toBe(true);

    const month = await getInsights(LOCAL_TEACHER_ID, { days: 30 }, deps);
    expect(month.data.sessions).toBe(3);
    expect((await getInsights(LOCAL_TEACHER_ID, { topicId: "nope", days: 7 }, deps)).filter).toEqual({ topicId: null, days: 90 });
  });

  it("never shows another teacher's class, and starts empty for a new teacher or class", async () => {
    await expect(getInsights(OTHER, { classId: fixtureClasses[0].id }, deps)).rejects.toThrow(TeacherError);
    expect((await getInsights(OTHER, {}, deps)).data.teams).toBe(0);
    const k = await createClass(OTHER, { name: "New", grade: 6 }, deps);
    expect((await getInsights(OTHER, { classId: k.id }, deps)).data).toMatchObject({ sessions: 0, next: [] });
  });

  it("offers a fresh case only when the class has not played it", async () => {
    const g7 = await getInsights(LOCAL_TEACHER_ID, { classId: fixtureClasses[0].id }, deps);
    expect(g7.freshCase).toBeNull();
  });

  it("uses the teacher's grade in place of the AI grade", async () => {
    const before = await getInsights(LOCAL_TEACHER_ID, {}, deps);
    const h = buildFixtureHistory(new Date());
    const acc = h.accusations.find((a) => !a.misconception_caught)!;
    const sessionId = h.teams.find((t) => t.id === acc.team_id)!.session_id;
    await overrideGrade(LOCAL_TEACHER_ID, sessionId, acc.id, { scores: { clue: 2, concept: 2, conclusion: 2 }, misconception_caught: true, note: "" }, deps);
    expect((await getInsights(LOCAL_TEACHER_ID, {}, deps)).data.caught).toBe(before.data.caught + 1);
  });
});
