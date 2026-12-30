import { describe, expect, it } from "vitest";
import { parentOf } from "./parent";

describe("parentOf", () => {
  it.each([
    ["/", null],
    ["/play", "/"],
    ["/play/case", "/"],
    ["/teacher", "/"],
    ["/teacher/login", "/"],
    ["/teacher/run", "/teacher"],
    ["/teacher/insights", "/teacher"],
    ["/teacher/classes/k1", "/teacher"],
    ["/teacher/cases", "/teacher"],
    ["/teacher/cases/new", "/teacher/cases"],
    ["/teacher/cases/c1", "/teacher/cases"],
    ["/teacher/sessions/s1", "/teacher"],
    ["/teacher/sessions/s1/report", "/teacher/sessions/s1"],
  ])("%s → %s", (path, parent) => {
    expect(parentOf(path)).toBe(parent);
  });
});
