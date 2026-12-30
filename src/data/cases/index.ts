import "server-only";
import type { CheckRow } from "@/lib/domain";
import { dyingGarden } from "./dying-garden";
import { rooftopDrop } from "./rooftop-drop";
import { shawlAndIce } from "./shawl-and-ice";
import type { SeedCase } from "./types";

export const seedCases: SeedCase[] = [dyingGarden, shawlAndIce, rooftopDrop];

export function getSeedCase(caseId: string): SeedCase | undefined {
  return seedCases.find((s) => s.row.id === caseId || s.row.slug === caseId);
}

/** Pre and post checks share questions so the shift is comparable. */
export const seedChecks: CheckRow[] = seedCases.flatMap((s) =>
  (["pre", "post"] as const).map((phase) => ({
    id: `00000000-0000-4000-9000-${String(s.row.number * 10 + (phase === "pre" ? 1 : 2)).padStart(12, "0")}`,
    case_id: s.row.id,
    phase,
    questions: s.check,
  })),
);
