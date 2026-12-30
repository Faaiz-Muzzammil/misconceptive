import { describe, expect, it } from "vitest";
import { applyScoringCaps, isMisconceptionCaught, total } from "./scoring";

const long = "The sheet blocked sunlight so the plants could not make food.";
const ctx = (explanation: string, correctSuspect = true, citedClueCount = 1, conceptNamed = "Photosynthesis") => ({
  correctSuspect,
  explanation,
  citedClueCount,
  conceptNamed,
});

describe("applyScoringCaps", () => {
  it("keeps full marks for full reasoning", () => {
    const s = applyScoringCaps({ clue: 2, concept: 2, conclusion: 2 }, ctx(long));
    expect(total(s)).toBe(6);
  });

  it("caps a correct culprit with no reasoning at 2/6 or less", () => {
    const s = applyScoringCaps({ clue: 0, concept: 0, conclusion: 2 }, ctx("B did it", true, 0, ""));
    expect(total(s)).toBeLessThanOrEqual(2);
  });

  it("gives no conclusion points to a wrong suspect", () => {
    const s = applyScoringCaps({ clue: 2, concept: 2, conclusion: 2 }, ctx(long, false));
    expect(s.conclusion).toBe(0);
  });

  it("caps very short explanations", () => {
    const s = applyScoringCaps({ clue: 2, concept: 2, conclusion: 2 }, ctx("no sun"));
    expect(s.concept).toBe(1);
    expect(s.conclusion).toBe(1);
  });

  it("clamps out of range scores from a model", () => {
    const s = applyScoringCaps({ clue: 5, concept: -1, conclusion: 2 } as never, ctx(long));
    expect(s).toEqual({ clue: 2, concept: 0, conclusion: 1 });
  });

  it("ignores a model's clue and concept scores when the team cited nothing and named nothing", () => {
    const s = applyScoringCaps({ clue: 2, concept: 2, conclusion: 2 }, ctx("B", true, 0, ""));
    expect(s).toEqual({ clue: 0, concept: 0, conclusion: 1 });
  });
});

describe("isMisconceptionCaught", () => {
  it("needs the right suspect, the full concept and a clue", () => {
    expect(isMisconceptionCaught({ clue: 1, concept: 2, conclusion: 2 }, true)).toBe(true);
    expect(isMisconceptionCaught({ clue: 0, concept: 2, conclusion: 2 }, true)).toBe(false);
    expect(isMisconceptionCaught({ clue: 2, concept: 1, conclusion: 2 }, true)).toBe(false);
    expect(isMisconceptionCaught({ clue: 2, concept: 2, conclusion: 0 }, false)).toBe(false);
  });
});
