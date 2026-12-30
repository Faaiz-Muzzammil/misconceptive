import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { misconceptions, topics } from "@/data/bank";
import { seedCases } from "@/data/cases";
import { competitors, problemStats } from "@/data/marketing";
import { DASH_PATTERN } from "@/lib/text";

/** Design rule: no hyphen or dash characters in any UI text or seed content. */

function strings(v: unknown, path = ""): { path: string; value: string }[] {
  if (typeof v === "string") return [{ path, value: v }];
  if (Array.isArray(v)) return v.flatMap((x, i) => strings(x, `${path}[${i}]`));
  if (v && typeof v === "object") return Object.entries(v).flatMap(([k, x]) => strings(x, path ? `${path}.${k}` : k));
  return [];
}

/** Ids, slugs and uuids are not UI text. */
const NOT_UI = /(^|\.)(id|slug|case_id|topic_id|misconception_id|culprit_id|key_clue_id|linked_suspect_id)$|\.id$/;

function offenders(v: unknown) {
  return strings(v).filter(({ path, value }) => !NOT_UI.test(path) && DASH_PATTERN.test(value));
}

describe("no dashes in UI text", () => {
  it("seed cases and checks", () => {
    for (const s of seedCases) {
      expect(offenders({ content: s.row.content, title: s.row.title, hook: s.row.hook, check: s.check, script: s.script })).toEqual([]);
    }
  });

  it("misconception bank and topics", () => {
    expect(offenders({ misconceptions, topics })).toEqual([]);
  });

  it("marketing data", () => {
    expect(offenders({ problemStats, competitors })).toEqual([]);
  });

  it("message catalogues", () => {
    const en = JSON.parse(readFileSync(join(process.cwd(), "messages", "en.json"), "utf8"));
    expect(offenders(en)).toEqual([]);
  });
});
