import { describe, expect, it } from "vitest";
import { cn } from "./utils";

describe("cn", () => {
  it("keeps a custom type size next to a colour", () => {
    expect(cn("text-label text-fg-muted")).toBe("text-label text-fg-muted");
    expect(cn("font-mono text-label uppercase", "text-fg")).toBe("font-mono text-label uppercase text-fg");
    expect(cn("text-h1", "text-accent")).toBe("text-h1 text-accent");
  });
  it("still lets a later size win over an earlier one", () => {
    expect(cn("text-label", "text-sm")).toBe("text-sm");
    expect(cn("text-body", "text-h3")).toBe("text-h3");
  });
});
