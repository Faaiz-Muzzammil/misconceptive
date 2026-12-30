import { describe, expect, it } from "vitest";
import { confrontLine, crackedSuspect, evidenceOf, nextStep, QUESTION_MAX } from "./progress";
import type { TeamView } from "./view-types";
import { majorityOf } from "@/lib/machines/game";

const suspect = (id: "A" | "B" | "C", name: string) => ({ id, name, role: "role", what_they_did: "did a thing", avatar_hint: "" });

function view(over: Partial<TeamView> = {}): TeamView {
  return {
    version: 0,
    session: { caseNumber: 1, status: "live", timerEndsAt: null, pausedAt: null, timerMinutes: 25, maxQuestions: 12, maxAccusations: 2, hintsOn: true },
    team: { name: "Sherlocks", members: [{ nickname: "Ayesha", role: "detective" }], resumeCode: "ABCDEF" },
    case: {
      title: "The Dying Garden",
      hook: "Plants are dying.",
      setting: "A garden.",
      language: "en",
      concept: { name: "Photosynthesis" },
      suspects: [suspect("A", "Bilal"), suspect("B", "Kamran"), suspect("C", "Ali")],
      clues: [
        { id: "c1", state: "open", text: "Every pot got the same water." },
        { id: "c4", state: "locked", gate_question: "What do plants need to make food?" },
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
  } as TeamView;
}

const asked = { from: "team" as const, text: "What did you do?" };
const said = { from: "suspect" as const, text: "I watered them." };
const heardAll = { A: [asked, said], B: [asked, said], C: [asked, said] };
const opened = {
  case: {
    ...view().case,
    clues: [
      { id: "c1", state: "open" as const, text: "Every pot got the same water." },
      { id: "c4", state: "open" as const, text: "Only the covered plants turned yellow." },
    ],
  },
  gateAnswers: { c4: "plants need sunlight to make food" },
};

describe("nextStep", () => {
  it("starts by asking, then asks for the rest", () => {
    expect(nextStep(view(), false)).toEqual({ kind: "ask" });
    expect(nextStep(view({ chats: { A: [asked, said], B: [], C: [] } }), false)).toEqual({ kind: "more", heard: 1, total: 3 });
  });

  it("sends the team to the locked clue once everyone is heard", () => {
    expect(nextStep(view({ chats: heardAll }), false)).toEqual({ kind: "gate" });
  });

  it("asks the team to confront suspects once a locked clue is open", () => {
    expect(nextStep(view({ chats: heardAll, ...opened }), false)).toEqual({ kind: "confront" });
  });

  it("moves on to the accusation once every suspect has seen the evidence", () => {
    const shown = { from: "team" as const, text: "Only the covered plants turned yellow. Plants need sunlight." };
    const chats = { A: [asked, shown], B: [asked, shown], C: [asked, shown] };
    expect(nextStep(view({ chats, ...opened }), false)).toEqual({ kind: "accuse" });
  });

  it("jumps to the accusation when a story breaks, time runs out or questions run out", () => {
    const cracked = { A: [], B: [asked, { from: "suspect" as const, text: "Fine, it was me.", cracked: true }], C: [] };
    expect(nextStep(view({ chats: cracked }), false)).toEqual({ kind: "cracked", suspectId: "B" });
    expect(nextStep(view(), true)).toEqual({ kind: "timeUp" });
    expect(nextStep(view({ questionsLeft: 0 }), false)).toEqual({ kind: "outOfQuestions" });
  });
});

describe("evidence and cracks", () => {
  it("lists only opened locked clues, with the team's own words", () => {
    expect(evidenceOf(view(opened))).toEqual([{ clueId: "c4", clueText: "Only the covered plants turned yellow.", idea: "plants need sunlight to make food" }]);
    expect(evidenceOf(view())).toEqual([]);
  });

  it("finds no crack until a suspect line is marked cracked", () => {
    expect(crackedSuspect(view({ chats: heardAll }))).toBeNull();
  });
});

describe("confrontLine", () => {
  it("joins the clue, the team's idea and the question", () => {
    expect(confrontLine("Only the covered plants turned yellow.", "plants need sunlight to make food", "How do you explain that?")).toBe(
      "Only the covered plants turned yellow. plants need sunlight to make food. How do you explain that?",
    );
  });

  it("cuts a long idea at a word so the line fits the question limit", () => {
    const line = confrontLine("Only the covered plants turned yellow.", "sunlight ".repeat(60), "How do you explain that?");
    expect(line.length).toBeLessThanOrEqual(QUESTION_MAX);
    expect(line.endsWith("How do you explain that?")).toBe(true);
    expect(line).not.toMatch(/sunligh\b/);
  });
});

describe("majorityOf", () => {
  const v = (suspectId: "A" | "B" | "C") => ({ nickname: "x", suspectId, reason: "" });
  it("picks a suspect only with more than half the votes", () => {
    expect(majorityOf([v("B"), v("B"), v("A")])).toBe("B");
    expect(majorityOf([v("A"), v("B")])).toBeNull();
    expect(majorityOf([v("C")])).toBe("C");
  });
});
