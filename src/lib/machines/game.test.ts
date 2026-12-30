import { describe, expect, it } from "vitest";
import { createActor, fromPromise, waitFor } from "xstate";
import type { TeamView } from "@/lib/game/view-types";
import { PlayApiError } from "@/lib/play/client-api";
import { canStepForward, gameMachine } from "./game";
import { joinMachine } from "./join";

function view(over: Partial<TeamView> = {}): TeamView {
  return {
    version: 0,
    session: { caseNumber: 1, status: "live", timerEndsAt: null, pausedAt: null, timerMinutes: 25, maxQuestions: 12, maxAccusations: 2, hintsOn: true },
    team: {
      name: "Sherlocks",
      members: [
        { nickname: "Ayesha", role: "detective" },
        { nickname: "Bilal", role: "analyst" },
      ],
      resumeCode: "ABCDEF",
    },
    case: {
      title: "The Dying Garden",
      hook: "Plants are dying.",
      setting: "A garden.",
      language: "en",
      concept: { name: "Photosynthesis" },
      suspects: [],
      clues: [
        { id: "c1", state: "open", text: "Same water." },
        { id: "c4", state: "locked", gate_question: "What do plants need?" },
      ],
    },
    stage: "investigating",
    outcome: null,
    questionsUsed: 0,
    questionsLeft: 12,
    chats: { A: [], B: [], C: [] },
    gateAttempts: {},
    gateAnswers: {},
    hints: [],
    hintsLeft: 3,
    teacherHints: [],
    accusations: [],
    accusationsLeft: 2,
    check: null,
    reveal: null,
    ...over,
  };
}

const fail = (code: ConstructorParameters<typeof PlayApiError>[0]) =>
  fromPromise(async (): Promise<never> => {
    throw new PlayApiError(code);
  });

function start(v: TeamView, actors: Record<string, unknown> = {}) {
  const actor = createActor(gameMachine.provide({ actors: actors as never }), { input: { view: v } });
  actor.start();
  return actor;
}

describe("game machine routing", () => {
  it("routes by stage", () => {
    expect(start(view({ stage: "pre_check" })).getSnapshot().value).toEqual({ preCheck: "filling" });
    expect(start(view({ stage: "post_check" })).getSnapshot().value).toEqual({ postCheck: "filling" });
    expect(start(view({ stage: "done" })).getSnapshot().value).toBe("debrief");
    expect(start(view()).getSnapshot().value).toBe("briefing");
    expect(start(view({ questionsUsed: 1 })).getSnapshot().value).toEqual({ investigating: "hub" });
  });
});

describe("asking", () => {
  it("sends, then shows the fresh view", async () => {
    const next = view({ questionsUsed: 1, questionsLeft: 11 });
    const a = start(view({ questionsUsed: 1 }), { ask: fromPromise(async () => ({ view: next, reply: { text: "Hi", cracked: false } })) });
    a.send({ type: "OPEN_CHAT", suspectId: "A" });
    a.send({ type: "SEND", text: "  " });
    expect(a.getSnapshot().value).toEqual({ investigating: { chat: "idle" } });
    a.send({ type: "SEND", text: "Hello?" });
    await waitFor(a, (s) => s.matches({ investigating: { chat: "idle" } }) && s.context.view === next);
  });

  it("offline goes to failed and retries when back online", async () => {
    let calls = 0;
    const a = start(view({ questionsUsed: 1 }), {
      ask: fromPromise(async () => {
        calls++;
        if (calls === 1) throw new PlayApiError("offline");
        return { view: view({ questionsUsed: 2 }), reply: { text: "Hi", cracked: false } };
      }),
    });
    a.send({ type: "OPEN_CHAT", suspectId: "A" });
    a.send({ type: "SEND", text: "Hello?" });
    await waitFor(a, (s) => s.matches({ investigating: { chat: "failed" } }));
    expect(a.getSnapshot().context.error).toBe("offline");
    expect(a.getSnapshot().context.pendingQuestion).toBe("Hello?");
    a.send({ type: "ONLINE" });
    await waitFor(a, (s) => s.matches({ investigating: { chat: "idle" } }) && s.context.view.questionsUsed === 2);
  });

  it("a final error (question cap) returns to idle with the error", async () => {
    const a = start(view({ questionsUsed: 1 }), { ask: fail("question_cap") });
    a.send({ type: "OPEN_CHAT", suspectId: "A" });
    a.send({ type: "SEND", text: "Hello?" });
    await waitFor(a, (s) => s.matches({ investigating: { chat: "idle" } }) && s.context.error === "question_cap");
  });

  it("switches to another suspect from inside a chat, but not mid question", async () => {
    let release: () => void = () => undefined;
    const a = start(view({ questionsUsed: 1 }), {
      ask: fromPromise(() => new Promise((r) => (release = () => r({ view: view({ questionsUsed: 2 }), reply: { text: "Hi", cracked: false } })))),
    });
    a.send({ type: "OPEN_CHAT", suspectId: "A" });
    a.send({ type: "OPEN_CHAT", suspectId: "B" });
    expect(a.getSnapshot().context.suspectId).toBe("B");
    expect(a.getSnapshot().value).toEqual({ investigating: { chat: "idle" } });
    a.send({ type: "SEND", text: "Hello?" });
    a.send({ type: "OPEN_CHAT", suspectId: "C" });
    expect(a.getSnapshot().context.suspectId).toBe("B");
    release();
    await waitFor(a, (s) => s.matches({ investigating: { chat: "idle" } }));
  });

  it("not joined goes to lost", async () => {
    const a = start(view({ questionsUsed: 1 }), { ask: fail("not_joined") });
    a.send({ type: "OPEN_CHAT", suspectId: "A" });
    a.send({ type: "SEND", text: "Hello?" });
    await waitFor(a, (s) => s.matches("lost"));
  });
});

describe("gates", () => {
  it("only opens locked clues, and lands in opened on a correct answer", async () => {
    const a = start(view({ questionsUsed: 1 }), { gate: fromPromise(async () => ({ view: view(), verdict: "correct" as const, nudge: null })) });
    a.send({ type: "OPEN_GATE", clueId: "c1" });
    expect(a.getSnapshot().value).toEqual({ investigating: "hub" });
    a.send({ type: "OPEN_GATE", clueId: "c4" });
    a.send({ type: "GATE_SUBMIT", answer: "sunlight makes food" });
    await waitFor(a, (s) => s.matches({ investigating: { gate: "opened" } }));
    // The clue points at someone: go straight to questioning them.
    a.send({ type: "OPEN_CHAT", suspectId: "B" });
    expect(a.getSnapshot().value).toEqual({ investigating: { chat: "idle" } });
    expect(a.getSnapshot().context.suspectId).toBe("B");
  });

  it("a partial answer shows the nudge and allows another try", async () => {
    const a = start(view({ questionsUsed: 1 }), { gate: fromPromise(async () => ({ view: view(), verdict: "partial" as const, nudge: "Close!" })) });
    a.send({ type: "OPEN_GATE", clueId: "c4" });
    a.send({ type: "GATE_SUBMIT", answer: "sun" });
    await waitFor(a, (s) => s.matches({ investigating: { gate: "answered" } }));
    expect(a.getSnapshot().context.gateResult).toEqual({ verdict: "partial", nudge: "Close!" });
  });
});

describe("accusing", () => {
  it("collects one vote per member, then needs a full draft before review", async () => {
    const after = view({ accusationsLeft: 1, accusations: [] });
    const a = start(view({ questionsUsed: 1 }), { accuse: fromPromise(async () => ({ view: after, accusationId: "x" })) });
    a.send({ type: "ACCUSE" });
    expect(a.getSnapshot().value).toEqual({ accusing: "votes" });
    a.send({ type: "VOTE", suspectId: "B", reason: " sheet " });
    expect(a.getSnapshot().value).toEqual({ accusing: "votes" });
    a.send({ type: "VOTE", suspectId: "A", reason: "" });
    expect(a.getSnapshot().value).toEqual({ accusing: "form" });
    expect(a.getSnapshot().context.draft.votes).toEqual([
      { nickname: "Ayesha", suspectId: "B", reason: "sheet" },
      { nickname: "Bilal", suspectId: "A", reason: "" },
    ]);

    a.send({ type: "REVIEW" });
    expect(a.getSnapshot().value).toEqual({ accusing: "form" });
    a.send({ type: "SET_SUSPECT", suspectId: "B" });
    a.send({ type: "TOGGLE_CLUE", clueId: "c1" });
    a.send({ type: "SET_CONCEPT", value: "Photosynthesis" });
    a.send({ type: "SET_EXPLANATION", value: "The sheet blocked the light." });
    a.send({ type: "PASTED" });
    a.send({ type: "REVIEW" });
    expect(a.getSnapshot().value).toEqual({ accusing: "confirm" });
    expect(a.getSnapshot().context.draft.pasted).toBe(true);

    a.send({ type: "SUBMIT" });
    await waitFor(a, (s) => s.matches("result"));
    a.send({ type: "CONTINUE" });
    expect(a.getSnapshot().value).toEqual({ investigating: "hub" });
  });

  it("a solo team skips votes, and cancel returns to the hub with a clean draft", () => {
    const solo = view({ questionsUsed: 1, team: { name: "Solo", members: [{ nickname: "Zara", role: "detective" }], resumeCode: "ABCDEF" } });
    const a = start(solo);
    a.send({ type: "ACCUSE" });
    expect(a.getSnapshot().value).toEqual({ accusing: "form" });
    a.send({ type: "SET_SUSPECT", suspectId: "A" });
    a.send({ type: "CANCEL" });
    expect(a.getSnapshot().value).toEqual({ investigating: "hub" });
    expect(a.getSnapshot().context.draft.suspectId).toBeNull();
  });

  it("caps cited clues at three", () => {
    const a = start(view({ questionsUsed: 1, team: { name: "Solo", members: [{ nickname: "Z", role: "detective" }], resumeCode: "ABCDEF" } }));
    a.send({ type: "ACCUSE" });
    for (const id of ["c1", "c2", "c3", "c4"]) a.send({ type: "TOGGLE_CLUE", clueId: id });
    expect(a.getSnapshot().context.draft.clueIds).toEqual(["c1", "c2", "c3"]);
  });

  it("after a closing accusation, continue goes to the post check", async () => {
    const closed = view({ stage: "post_check", outcome: "closed", accusationsLeft: 0 });
    const a = start(view({ questionsUsed: 1, team: { name: "Solo", members: [{ nickname: "Z", role: "detective" }], resumeCode: "ABCDEF" } }), {
      accuse: fromPromise(async () => ({ view: closed, accusationId: "x" })),
    });
    a.send({ type: "ACCUSE" });
    a.send({ type: "SET_SUSPECT", suspectId: "A" });
    a.send({ type: "TOGGLE_CLUE", clueId: "c1" });
    a.send({ type: "SET_CONCEPT", value: "Water" });
    a.send({ type: "SET_EXPLANATION", value: "Too much water." });
    a.send({ type: "REVIEW" });
    a.send({ type: "SUBMIT" });
    await waitFor(a, (s) => s.matches("result"));
    a.send({ type: "CONTINUE" });
    expect(a.getSnapshot().value).toEqual({ postCheck: "filling" });
  });
});

describe("checks", () => {
  it("needs both tiers of every question before submitting", async () => {
    const pre = view({
      stage: "pre_check",
      check: { phase: "pre", questions: [{ id: "q1", prompt: "?", answers: [{ id: "a", text: "A" }], reasons: [{ id: "r1", text: "R" }] }] },
    });
    const a = start(pre, { check: fromPromise(async () => ({ view: view() })) });
    a.send({ type: "CHECK_ANSWER", questionId: "q1", kind: "answer", optionId: "a" });
    a.send({ type: "SUBMIT" });
    expect(a.getSnapshot().value).toEqual({ preCheck: "filling" });
    a.send({ type: "CHECK_ANSWER", questionId: "q1", kind: "reason", optionId: "r1" });
    a.send({ type: "SUBMIT" });
    await waitFor(a, (s) => s.matches("briefing"));
  });
});

describe("back and forward inside the case", () => {
  it("reopens the conversation or the locked clue the team left", () => {
    const a = createActor(gameMachine, { input: { view: view({ questionsUsed: 1 }) } });
    a.start();
    a.send({ type: "FORWARD" });
    expect(a.getSnapshot().matches({ investigating: "hub" })).toBe(true);
    a.send({ type: "OPEN_CHAT", suspectId: "B" });
    a.send({ type: "BACK" });
    a.send({ type: "FORWARD" });
    expect(a.getSnapshot().matches({ investigating: "chat" })).toBe(true);
    expect(a.getSnapshot().context.suspectId).toBe("B");
    a.send({ type: "BACK" });
    a.send({ type: "OPEN_GATE", clueId: "c4" });
    a.send({ type: "BACK" });
    a.send({ type: "FORWARD" });
    expect(a.getSnapshot().matches({ investigating: "gate" })).toBe(true);
  });

  it("does not go forward to a clue that is already open", () => {
    const { context } = createActor(gameMachine, { input: { view: view() } }).getSnapshot();
    expect(canStepForward({ ...context, ahead: "gate", clueId: "c1" })).toBe(false);
    expect(canStepForward({ ...context, ahead: "gate", clueId: "c4" })).toBe(true);
  });
});

describe("join machine", () => {
  it("cleans the code, needs a name and a nickname, and rotates roles", async () => {
    const a = createActor(joinMachine.provide({ actors: { join: fromPromise(async () => ({ view: view() })) as never } }), { input: {} });
    a.start();
    a.send({ type: "SET_CODE", value: "gar den!" });
    expect(a.getSnapshot().context.code).toBe("GARDEN");
    a.send({ type: "SUBMIT" });
    expect(a.getSnapshot().value).toEqual({ newTeam: "editing" });
    a.send({ type: "SET_NAME", value: "Sherlocks" });
    a.send({ type: "SET_NICKNAME", index: 0, value: "Ayesha" });
    a.send({ type: "ROTATE_ROLES" });
    expect(a.getSnapshot().context.roles).toEqual(["recorder", "detective", "analyst"]);
    a.send({ type: "SUBMIT" });
    await waitFor(a, (s) => s.matches("joined"));
  });

  it("shows the server error and stays editable", async () => {
    const a = createActor(joinMachine.provide({ actors: { join: fail("name_taken") as never } }), { input: { code: "GARDEN" } });
    a.start();
    a.send({ type: "SET_NAME", value: "Sherlocks" });
    a.send({ type: "SET_NICKNAME", index: 0, value: "Ayesha" });
    a.send({ type: "SUBMIT" });
    await waitFor(a, (s) => s.matches({ newTeam: "editing" }) && s.context.error === "name_taken");
  });
});
