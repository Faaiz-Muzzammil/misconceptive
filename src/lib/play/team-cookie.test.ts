import { describe, expect, it } from "vitest";
import { openTeamCookie, sealTeamId } from "./team-cookie";

describe("team cookie", () => {
  it("round trips a team id", () => {
    expect(openTeamCookie(sealTeamId("abc-123"))).toBe("abc-123");
  });
  it("rejects edits, junk and empty values", () => {
    const sealed = sealTeamId("abc-123");
    expect(openTeamCookie(sealed.replace("abc", "abd"))).toBeNull();
    expect(openTeamCookie(`${sealed}x`)).toBeNull();
    expect(openTeamCookie("abc-123")).toBeNull();
    expect(openTeamCookie(undefined)).toBeNull();
  });
});
