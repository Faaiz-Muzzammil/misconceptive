import { describe, expect, it } from "vitest";
import { misconceptions, topics } from "@/data/bank";
import { seedCases } from "@/data/cases";
import { AiOutputError } from "@/lib/ai/errors";
import { MockUnavailableError, mockProvider } from "@/lib/ai/mock";
import type { AiProvider, GenerateCaseInput } from "@/lib/ai/provider";
import { generateAuditedCase } from "./generate";
import type { Case } from "./schema";

const garden = seedCases[0].row.content as Case;
const m = misconceptions.find((x) => x.id === garden.misconception.id)!;
const input: GenerateCaseInput = { topic: topics.find((t) => t.id === m.topic_id)!, misconception: m, grade: 7, language: "en", setting: "home" };
const bank = misconceptions;

const passAudit: AiProvider["auditCase"] = async () => ({
  passed: true,
  believer: { identified_unique_culprit: false, picked: null, reasoning: "Nobody stands out." },
  knower: { identified_unique_culprit: true, picked: "B", reasoning: "The sheet blocked light." },
});
const failAudit: AiProvider["auditCase"] = async () => ({
  passed: false,
  believer: { identified_unique_culprit: true, picked: "B", reasoning: "He sounds shifty." },
  knower: { identified_unique_culprit: true, picked: "B", reasoning: "The sheet blocked light." },
});

function scripted(cases: unknown[], audits: AiProvider["auditCase"][]) {
  const seen: GenerateCaseInput[] = [];
  const ai: AiProvider = {
    ...mockProvider,
    async generateCase(i) {
      seen.push(i);
      const next = cases.shift();
      if (next instanceof Error) throw next;
      return structuredClone(next);
    },
    auditCase: (c) => (audits.shift() ?? passAudit)(c),
  };
  return { ai, seen };
}

describe("case generation pipeline", () => {
  it("returns a valid, audited case on the first try with the mock", async () => {
    const r = await generateAuditedCase(input, { ai: mockProvider, bank });
    expect(r.ok).toBe(true);
    expect(r.content?.title).toBe(garden.title);
    expect(r.audit_report).toMatchObject({ passed: true, attempts: 1, code_errors: [] });
  });

  it("feeds validation errors into the next attempt", async () => {
    const broken = { ...garden, key_clue_id: "c9" };
    const { ai, seen } = scripted([broken, garden], [passAudit]);
    const r = await generateAuditedCase(input, { ai, bank });
    expect(r.ok).toBe(true);
    expect(r.audit_report.attempts).toBe(2);
    expect(seen[0].previousProblems).toEqual([]);
    expect(seen[1].previousProblems?.join(" ")).toMatch(/key_clue_id/);
  });

  it("feeds a failed audit into the next attempt", async () => {
    const { ai, seen } = scripted([garden, garden], [failAudit, passAudit]);
    const r = await generateAuditedCase(input, { ai, bank });
    expect(r.ok).toBe(true);
    expect(seen[1].previousProblems?.join(" ")).toMatch(/believes the wrong idea could still pick the culprit/);
  });

  it("retries a malformed answer", async () => {
    const { ai, seen } = scripted([new AiOutputError("bad_shape", ["suspects: expected array"]), garden], [passAudit]);
    const r = await generateAuditedCase(input, { ai, bank });
    expect(r.ok).toBe(true);
    expect(seen[1].previousProblems).toEqual(["suspects: expected array"]);
  });

  it("stops after two retries and shows the teacher what failed", async () => {
    const { ai, seen } = scripted([garden, garden, garden, garden], [failAudit, failAudit, failAudit, failAudit]);
    const r = await generateAuditedCase(input, { ai, bank });
    expect(seen).toHaveLength(3);
    expect(r.ok).toBe(false);
    expect(r.content?.title).toBe(garden.title);
    expect(r.audit_report).toMatchObject({ passed: false, attempts: 3 });
    expect(r.audit_report.believer.reasoning).toBe("He sounds shifty.");
  });

  it("never returns a case that failed validation", async () => {
    const bad = { ...garden, misconception: { ...garden.misconception, id: "invented_idea" } };
    const { ai } = scripted([bad, bad, bad], []);
    const r = await generateAuditedCase(input, { ai, bank });
    expect(r.ok).toBe(false);
    expect(r.content).toBeNull();
    expect(r.audit_report.code_errors.join(" ")).toMatch(/not in the bank/);
  });

  it("does not retry when the AI is not available at all", async () => {
    const other = misconceptions.find((x) => x.id === "heat_cold_flows")!;
    await expect(generateAuditedCase({ ...input, misconception: other }, { ai: mockProvider, bank })).rejects.toBeInstanceOf(MockUnavailableError);
  });
});
