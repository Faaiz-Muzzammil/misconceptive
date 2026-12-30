import { describe, expect, it } from "vitest";
import type { EventRow, GameEventInput } from "@/lib/domain";
import { deriveTeamState } from "./derive";

let n = 0;
const ev = (e: GameEventInput): EventRow => ({ ...e, id: `e${++n}`, team_id: "t", created_at: `2026-12-06T09:00:${String(n).padStart(2, "0")}Z` }) as EventRow;

const scores = { clue: 1, concept: 1, conclusion: 0 } as const;

describe("deriveTeamState", () => {
  it("starts empty", () => {
    const s = deriveTeamState([], 2);
    expect(s).toMatchObject({ questionsUsed: 0, unlockedClueIds: [], outcome: null, joinedAt: null });
  });

  it("folds chats, unlocks and hints in order", () => {
    const s = deriveTeamState(
      [
        ev({ type: "joined", payload: { members: [] } }),
        ev({ type: "question_asked", payload: { suspect_id: "A", text: "Hi?" } }),
        ev({ type: "suspect_replied", payload: { suspect_id: "A", text: "Hello.", cracked: false, deflected: false } }),
        ev({ type: "gate_attempted", payload: { clue_id: "c4", answer: "x", verdict: "incorrect" } }),
        ev({ type: "gate_attempted", payload: { clue_id: "c4", answer: "y", verdict: "correct" } }),
        ev({ type: "clue_unlocked", payload: { clue_id: "c4" } }),
        ev({ type: "clue_unlocked", payload: { clue_id: "c4" } }),
        ev({ type: "hint_used", payload: { level: 1, text: "Look again." } }),
      ],
      2,
    );
    expect(s.joinedAt).toBe("2026-12-06T09:00:01Z");
    expect(s.questionsUsed).toBe(1);
    expect(s.chats.A.map((c) => c.from)).toEqual(["team", "suspect"]);
    expect(s.unlockedClueIds).toEqual(["c4"]);
    expect(s.gateAttempts.c4).toBe(2);
    expect(s.hints).toHaveLength(1);
  });

  it("closes after the last wrong accusation and solves on a right one", () => {
    const acc = (id: string, correct: boolean): EventRow[] => [
      ev({ type: "accusation", payload: { accusation_id: id, suspect_id: "A", cited_clue_ids: ["c1"], concept_named: "x", explanation: "y", pasted: false } }),
      ev({ type: "graded", payload: { accusation_id: id, correct, scores, misconception_caught: false, student_feedback: ["a", "b"], teacher_feedback: "t" } }),
    ];
    expect(deriveTeamState(acc("1", false), 2).outcome).toBeNull();
    expect(deriveTeamState([...acc("1", false), ...acc("2", false)], 2).outcome).toBe("closed");
    expect(deriveTeamState([...acc("1", false), ...acc("2", true)], 2).outcome).toBe("solved");
  });

  it("ignores a grade with no matching accusation", () => {
    const s = deriveTeamState(
      [ev({ type: "graded", payload: { accusation_id: "x", correct: true, scores, misconception_caught: false, student_feedback: ["a", "b"], teacher_feedback: "t" } })],
      2,
    );
    expect(s.accusations).toHaveLength(0);
    expect(s.outcome).toBeNull();
  });
});
