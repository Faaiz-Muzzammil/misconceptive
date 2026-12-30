import { describe, expect, it } from "vitest";
import { misconceptions } from "@/data/bank";
import { seedCases } from "@/data/cases";
import { toPublicCase } from "./redact";
import type { Case } from "./schema";
import { validateCase } from "./validate";

const garden = () => structuredClone(seedCases[0].row.content) as Case;

describe("seeded cases", () => {
  it.each(seedCases.map((s) => [s.row.title, s]))("%s passes schema and content validation", (_title, s) => {
    const r = validateCase(s.row.content, misconceptions);
    expect(r.errors).toEqual([]);
    expect(r.ok).toBe(true);
  });

  it("seeds the reference case exactly", () => {
    const c = garden();
    expect(c.title).toBe("The Dying Garden");
    expect(c.concept.name).toBe("Photosynthesis");
    const [a, b, cc] = c.suspects;
    expect([a.role, b.role, cc.role]).toEqual(["The gardener", "The neighbour", "The son"]);
    expect(b.is_culprit).toBe(true);
    expect(b.lie).toBe("Plants get food from soil. The sheet did nothing.");
    expect(c.clues.find((cl) => cl.id === c.key_clue_id)?.text).toBe("Only the covered plants turned yellow.");
    expect(c.misconception.wrong_idea).toBe("Plants get their food from the soil.");
  });
});

describe("schema rules", () => {
  it("rejects two culprits", () => {
    const c = garden();
    c.suspects[0].is_culprit = true;
    c.suspects[0].lie = "Water is plant food.";
    const r = validateCase(c, misconceptions);
    expect(r.ok).toBe(false);
    expect(r.errors.join(" ")).toMatch(/Exactly one culprit/);
  });

  it("rejects a culprit without a lie", () => {
    const c = garden();
    delete c.suspects[1].lie;
    expect(validateCase(c, misconceptions).errors.join(" ")).toMatch(/must have a lie/);
  });

  it("rejects a lie on an innocent suspect", () => {
    const c = garden();
    c.suspects[0].lie = "I did nothing.";
    expect(validateCase(c, misconceptions).errors.join(" ")).toMatch(/Only the culprit/);
  });

  it("rejects an ungated key clue", () => {
    const c = garden();
    const key = c.clues.find((cl) => cl.id === c.key_clue_id)!;
    key.unlock = { type: "free" };
    expect(validateCase(c, misconceptions).errors.join(" ")).toMatch(/key clue must be behind a concept gate/);
  });

  it("rejects a case with no gates", () => {
    const c = garden();
    c.clues.forEach((cl) => (cl.unlock = { type: "free" }));
    expect(validateCase(c, misconceptions).errors.join(" ")).toMatch(/At least one clue must be a concept gate/);
  });

  it("rejects fewer than 4 clues", () => {
    const c = garden();
    c.clues = c.clues.slice(2);
    expect(validateCase(c, misconceptions).ok).toBe(false);
  });

  it("rejects a solution that names an innocent", () => {
    const c = garden();
    c.solution.culprit_id = "A";
    expect(validateCase(c, misconceptions).errors.join(" ")).toMatch(/must match the culprit/);
  });
});

describe("content rules", () => {
  it("rejects an invented misconception", () => {
    const c = garden();
    c.misconception.id = "made_up_idea";
    expect(validateCase(c, misconceptions).errors.join(" ")).toMatch(/not in the bank/);
  });

  it("rejects a reworded wrong idea", () => {
    const c = garden();
    c.misconception.wrong_idea = "Plants eat dirt.";
    expect(validateCase(c, misconceptions).errors.join(" ")).toMatch(/word for word/);
  });

  it("rejects a clue that names the culprit", () => {
    const c = garden();
    c.clues[0].text = "The neighbour was seen near the pots.";
    expect(validateCase(c, misconceptions).errors.join(" ")).toMatch(/names the culprit/);
  });

  it("rejects a clue of 15 words or more", () => {
    const c = garden();
    c.clues[0].text = "Every single pot in the whole garden got exactly the same amount of water each morning.";
    expect(validateCase(c, misconceptions).errors.join(" ")).toMatch(/under 15 words/);
  });

  it.each([
    ["violence", "Someone tried to kill the plants with a knife."],
    ["religion", "He went to the mosque after watering."],
    ["injury", "Ali had blood on his hands."],
  ])("rejects %s", (_kind, text) => {
    const c = garden();
    c.suspects[0].truths[0] = text;
    expect(validateCase(c, misconceptions).ok).toBe(false);
  });

  it("does not flag innocent words that contain banned stems", () => {
    const c = garden();
    c.suspects[0].truths[0] = "I have real skill with plants. Good soil helps.";
    expect(validateCase(c, misconceptions).ok).toBe(true);
  });
});

describe("toPublicCase (secrecy)", () => {
  it.each(seedCases.map((s) => [s.row.title, s]))("%s leaks no secrets before unlocks", (_t, s) => {
    const c = s.row.content;
    const pub = JSON.stringify(toPublicCase(c));
    const culprit = c.suspects.find((x) => x.is_culprit)!;
    expect(pub).not.toContain(culprit.lie!);
    expect(pub).not.toMatch(/is_culprit|culprit|lie|accepted_idea|key_clue|rubric|solution|debrief|misconception|one_line_truth/);
    c.clues.forEach((cl) => {
      if (cl.unlock.type === "concept_gate") {
        expect(pub).not.toContain(cl.unlock.accepted_idea);
        expect(pub).not.toContain(cl.text);
      }
    });
    for (const t of c.suspects.flatMap((x) => x.truths)) expect(pub).not.toContain(t);
  });

  it("shows a gated clue only after it is unlocked", () => {
    const c = garden();
    const locked = toPublicCase(c).clues.find((cl) => cl.id === "c4");
    expect(locked).toEqual({ id: "c4", state: "locked", gate_question: "What do plants need to make their own food?" });
    const open = toPublicCase(c, ["c4"]).clues.find((cl) => cl.id === "c4");
    expect(open).toMatchObject({ state: "open", text: "Only the covered plants turned yellow." });
  });
});
