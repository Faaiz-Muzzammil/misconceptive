import { beforeEach, describe, expect, it } from "vitest";
import { mockProvider } from "@/lib/ai/mock";
import { getSeedCase } from "@/data/cases";
import { memoryRepository, resetMemoryStore } from "@/lib/db/memory";
import type { Member } from "@/lib/domain";
import { accuse, askSuspect, attemptGate, type Deps, GameError, getTeamView, joinTeam, rejoinTeam, submitCheck, takeHint } from "./engine";

let clock = new Date("2026-12-06T09:00:00Z");
const deps: Deps = { repo: memoryRepository, ai: mockProvider, now: () => clock };

const members: Member[] = [
  { nickname: "Ayesha", role: "detective" },
  { nickname: "Bilal", role: "analyst" },
  { nickname: "Sana", role: "recorder" },
];

const garden = getSeedCase("the-dying-garden")!.row.content;
const goodCheck = ["q1", "q2", "q3"].map((q) => ({ question_id: q, answer_id: "b", reason_id: "r2" }));

async function joined(name = "Sherlocks") {
  const { teamId } = await joinTeam({ code: "garden", teamName: name, members }, deps);
  await submitCheck(teamId, "pre", goodCheck, deps);
  return teamId;
}

async function code(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return "ok";
  } catch (e) {
    return e instanceof GameError ? e.code : String(e);
  }
}

beforeEach(() => {
  resetMemoryStore();
  clock = new Date();
});

describe("joining", () => {
  it("joins with a class code, in any case, and starts on the pre check", async () => {
    const { teamId, view } = await joinTeam({ code: " garden ", teamName: "Sherlocks", members }, deps);
    expect(teamId).toBeTruthy();
    expect(view.stage).toBe("pre_check");
    expect(view.check?.questions).toHaveLength(3);
    expect(view.team.resumeCode).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(view.session.timerEndsAt).not.toBeNull();
  });

  it("rejects unknown codes and taken names", async () => {
    expect(await code(joinTeam({ code: "ZZZZZZ", teamName: "X", members }, deps))).toBe("bad_code");
    expect(await code(joinTeam({ code: "GARD", teamName: "X", members }, deps))).toBe("bad_code");
    await joinTeam({ code: "GARDEN", teamName: "Sherlocks", members }, deps);
    expect(await code(joinTeam({ code: "GARDEN", teamName: "sherlocks", members }, deps))).toBe("name_taken");
  });

  it("rejoins with the resume code", async () => {
    const { view } = await joinTeam({ code: "GARDEN", teamName: "Sherlocks", members }, deps);
    const again = await rejoinTeam(view.team.resumeCode.toLowerCase(), deps);
    expect(again.view.team.name).toBe("Sherlocks");
    expect(await code(rejoinTeam("ZZZZZZ", deps))).toBe("bad_resume_code");
  });

  it("check answers never carry the answer key", async () => {
    const { view } = await joinTeam({ code: "GARDEN", teamName: "Sherlocks", members }, deps);
    expect(JSON.stringify(view.check)).not.toMatch(/correct|misconception_id/);
  });
});

describe("secrecy", () => {
  it("the live view holds no culprit, lie, gate answers, key clue, solution, debrief or rubric", async () => {
    const teamId = await joined();
    await askSuspect(teamId, "B", "Why did you cover the pots?", deps);
    const json = JSON.stringify(await getTeamView(teamId, deps));
    const culprit = garden.suspects.find((s) => s.is_culprit)!;
    for (const secret of [
      "is_culprit",
      "key_clue_id",
      "accepted_idea",
      "rubric",
      "debrief",
      "solution",
      culprit.lie!,
      garden.misconception.wrong_idea,
      garden.debrief.explanation,
      garden.solution.reasoning_chain.conclusion,
      garden.clues.find((c) => c.id === garden.key_clue_id)!.text,
      ...garden.clues.flatMap((c) => (c.unlock.type === "concept_gate" ? [c.unlock.accepted_idea] : [])),
    ]) {
      expect(json, secret).not.toContain(secret);
    }
  });
});

describe("investigating", () => {
  it("asks are blocked until the pre check is done", async () => {
    const { teamId } = await joinTeam({ code: "GARDEN", teamName: "Early", members }, deps);
    expect(await code(askSuspect(teamId, "A", "Hello?", deps))).toBe("invalid");
  });

  it("records questions and replies in the log and counts them", async () => {
    const teamId = await joined();
    const { view, reply } = await askSuspect(teamId, "A", "How often do you water the plants?", deps);
    expect(reply.text.split(/\s+/).length).toBeLessThanOrEqual(40);
    expect(view.questionsUsed).toBe(1);
    expect(view.questionsLeft).toBe(11);
    expect(view.chats.A).toHaveLength(2);
  });

  it("stops at the question cap", async () => {
    const teamId = await joined();
    for (let i = 0; i < 12; i++) await askSuspect(teamId, "C", `Question number ${i}?`, deps);
    expect(await code(askSuspect(teamId, "C", "One more?", deps))).toBe("question_cap");
  });

  it("stops questions when the clock runs out, but still allows an accusation", async () => {
    const teamId = await joined();
    clock = new Date(Date.now() + 26 * 60_000);
    expect(await code(askSuspect(teamId, "A", "Hello?", deps))).toBe("time_up");
    const { view } = await accuse(
      teamId,
      { suspectId: "A", citedClueIds: ["c1"], conceptNamed: "Water", explanation: "He watered them too much I think.", pasted: false, votes: [] },
      deps,
    );
    expect(view.accusations).toHaveLength(1);
  });

  it("rejects long and empty messages", async () => {
    const teamId = await joined();
    expect(await code(askSuspect(teamId, "A", "   ", deps))).toBe("invalid");
    expect(await code(askSuspect(teamId, "A", "x".repeat(201), deps))).toBe("too_long");
  });

  it("blocks personal info and abuse before it is stored or sent to the AI, logging only a flag", async () => {
    const teamId = await joined();
    let aiCalls = 0;
    const spy: Deps = { ...deps, ai: { ...mockProvider, suspectReply: async (i) => (aiCalls++, mockProvider.suspectReply(i)) } };
    expect(await code(askSuspect(teamId, "A", "my number is 0300 1234567", spy))).toBe("blocked_input");
    expect(await code(attemptGate(teamId, "c4", "shit answer", spy))).toBe("blocked_input");
    expect(aiCalls).toBe(0);
    const events = await memoryRepository.listEvents(teamId);
    const flags = events.filter((e) => e.type === "input_flagged");
    expect(flags.map((f) => f.payload)).toEqual([
      { where: "question", reason: "personal_info" },
      { where: "gate", reason: "abuse" },
    ]);
    expect(JSON.stringify(events)).not.toContain("1234567");
    expect((await getTeamView(teamId, deps)).questionsUsed).toBe(0);
  });

  it("points a student in distress to a grown up and flags it for the teacher", async () => {
    const teamId = await joined();
    expect(await code(askSuspect(teamId, "B", "i want to kill myself", deps))).toBe("wellbeing");
    const events = await memoryRepository.listEvents(teamId);
    expect(events.at(-1)?.payload).toEqual({ where: "question", reason: "wellbeing" });
  });

  it("screens team and member names at join", async () => {
    expect(await code(joinTeam({ code: "GARDEN", teamName: "www.spam.com", members }, deps))).toBe("blocked_input");
    expect(await code(joinTeam({ code: "GARDEN", teamName: "Owls", members: [{ nickname: "bitch", role: "detective" }] }, deps))).toBe("blocked_input");
  });

  it("opens a gated clue only with the right idea", async () => {
    const teamId = await joined();
    const wrong = await attemptGate(teamId, "c4", "They need soil", deps);
    expect(wrong.verdict).toBe("incorrect");
    const partial = await attemptGate(teamId, "c4", "sunlight", deps);
    expect(partial.verdict).toBe("partial");
    expect(partial.nudge).toBeTruthy();
    const right = await attemptGate(teamId, "c4", "Plants use sunlight to make their food", deps);
    expect(right.verdict).toBe("correct");
    expect(right.view.case.clues.find((c) => c.id === "c4")).toMatchObject({ state: "open", text: "Only the covered plants turned yellow." });
    expect(right.view.gateAttempts.c4).toBe(3);
    expect(await code(attemptGate(teamId, "c4", "again", deps))).toBe("already_open");
    expect(await code(attemptGate(teamId, "c1", "free clue", deps))).toBe("invalid");
  });

  it("gives three hints, then no more", async () => {
    const teamId = await joined();
    for (let i = 0; i < 3; i++) await takeHint(teamId, deps);
    const view = await getTeamView(teamId, deps);
    expect(view.hints).toHaveLength(3);
    expect(view.hintsLeft).toBe(0);
    expect(view.hints.join(" ")).not.toContain(garden.suspects.find((s) => s.is_culprit)!.name);
    expect(await code(takeHint(teamId, deps))).toBe("no_hints");
  });
});

describe("accusing", () => {
  const strong = {
    suspectId: "B" as const,
    citedClueIds: ["c4"],
    conceptNamed: "Photosynthesis",
    explanation: "Only the covered plants turned yellow because the sheet blocked sunlight, and plants make their food using light.",
    pasted: false,
    votes: [
      { nickname: "Ayesha", suspectId: "B" as const, reason: "The sheet" },
      { nickname: "Bilal", suspectId: "B" as const, reason: "" },
      { nickname: "Sana", suspectId: "C" as const, reason: "Soil" },
    ],
  };

  it("only lets a team cite clues it has opened", async () => {
    const teamId = await joined();
    expect(await code(accuse(teamId, strong, deps))).toBe("invalid");
  });

  it("a wrong accusation leaves one retry, the second closes the case and reveals it", async () => {
    const teamId = await joined();
    const first = await accuse(teamId, { ...strong, suspectId: "A", citedClueIds: ["c1"] }, deps);
    expect(first.view.stage).toBe("investigating");
    expect(first.view.accusationsLeft).toBe(1);
    expect(first.view.accusations[0]).toMatchObject({ correct: false });
    expect(first.view.accusations[0].scores.conclusion).toBe(0);
    expect(first.view.reveal).toBeNull();

    const second = await accuse(teamId, { ...strong, suspectId: "C", citedClueIds: ["c2"] }, deps);
    expect(second.view.outcome).toBe("closed");
    expect(second.view.stage).toBe("post_check");
    expect(second.view.reveal?.culprit_id).toBe("B");
    expect(await code(accuse(teamId, strong, deps))).toBe("case_over");
  });

  it("a strong accusation solves the case and catches the misconception", async () => {
    const teamId = await joined();
    await attemptGate(teamId, "c4", "Plants use sunlight to make their food", deps);
    const { view } = await accuse(teamId, strong, deps);
    expect(view.outcome).toBe("solved");
    expect(view.accusations[0]).toMatchObject({ correct: true, misconception_caught: true, scores: { clue: 2, concept: 2, conclusion: 2 } });
    expect(view.reveal?.lie).toBe(garden.suspects.find((s) => s.is_culprit)!.lie);

    const done = await submitCheck(teamId, "post", goodCheck, deps);
    expect(done.stage).toBe("done");
  });

  it("a right suspect with no reasoning scores 2 of 6 at most", async () => {
    const teamId = await joined();
    const { view } = await accuse(teamId, { ...strong, citedClueIds: ["c3"], conceptNamed: "Dunno", explanation: "It was him." }, deps);
    const s = view.accusations[0].scores;
    expect(view.outcome).toBe("solved");
    expect(s.clue + s.concept + s.conclusion).toBeLessThanOrEqual(2);
    expect(view.accusations[0].misconception_caught).toBe(false);
  });

  it("logs individual votes and the paste flag", async () => {
    const teamId = await joined();
    await accuse(teamId, { ...strong, citedClueIds: ["c3"], pasted: true }, deps);
    const events = await memoryRepository.listEvents(teamId);
    expect(events.filter((e) => e.type === "individual_answer")).toHaveLength(3);
    expect(events.find((e) => e.type === "accusation")?.payload).toMatchObject({ pasted: true });
  });
});
