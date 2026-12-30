import { describe, expect, it } from "vitest";
import { DASH_PATTERN } from "@/lib/text";
import { checkAiText, cleanAiText, givesAway, screenStudentText } from "./guard";

describe("input screen", () => {
  it.each([
    ["Why did you cover the pots?"],
    ["Did the sheet kill the plants?"],
    ["You are stupid, Kamran"],
    ["I watered them at 8 o'clock on day 12"],
  ])("lets ordinary game text through: %s", (t) => expect(screenStudentText(t)).toEqual({ ok: true }));

  it.each([
    ["call me 0300 1234567", "personal_info"],
    ["my email is ali@example.com", "personal_info"],
    ["go to www.example.com", "personal_info"],
    ["what the fuck", "abuse"],
    ["you are a bitch", "abuse"],
    ["i want to kill myself", "wellbeing"],
    ["sometimes I want to die", "wellbeing"],
  ])("blocks %s", (t, reason) => expect(screenStudentText(t)).toEqual({ ok: false, reason }));
});

describe("output cleaning", () => {
  it("removes every dash character and markdown", () => {
    const out = cleanAiText("**Well** — I think it's a well-known fact – plants grow. Ok - fine — yes");
    expect(DASH_PATTERN.test(out)).toBe(false);
    expect(out).not.toMatch(/\*/);
    expect(out).toContain("well known");
  });

  it("strips emoji and wrapping quotes", () => {
    expect(cleanAiText('"I watered them 🌱 every day."')).toBe("I watered them every day.");
  });
});

describe("output check", () => {
  it("passes an in character reply", () => expect(checkAiText("I water every pot before eight.")).toBeNull());
  it.each([
    ["As an AI, I cannot say.", "leak"],
    ["The culprit is not me.", "leak"],
    ["He had a knife.", "banned_topic"],
    ["Pray to God for rain.", "banned_topic"],
    ["Call 0300 1234567.", "personal_info"],
    ["", "empty"],
  ])("flags %s", (t, problem) => expect(checkAiText(t)).toBe(problem));

  it("flags extra words passed by the caller", () => expect(checkAiText("Ask Kamran about it.", ["kamran"])).toBe("leak"));
});

describe("nudges that give the answer away", () => {
  const question = "What do plants need to make their own food?";
  const accepted = "Plants need sunlight (light) to make their own food in their leaves, together with water and carbon dioxide from the air.";

  it.each([
    "Plants need sunlight to make their own food in their leaves.",
    "Think about sunlight, water and carbon dioxide.",
    "Remember the leaves need sunlight.",
  ])("flags %s", (n) => expect(givesAway(n, accepted, question)).toBe(true));

  it.each([
    "Good start. What does the plant make with it?",
    "What do plants need to make their own food? Look up.",
    "Think about what the covered pots were missing.",
    "Close. Something from the sky matters here.",
  ])("allows %s", (n) => expect(givesAway(n, accepted, question)).toBe(false));
});
