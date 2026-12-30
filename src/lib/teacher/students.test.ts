import { describe, expect, it } from "vitest";
import { getSeedCase } from "@/data/cases";
import type { ClassRow, EventRow, SessionRow, TeamRow } from "@/lib/domain";
import { studentInsights, type StudentPlay } from "./students";

const caseRow = getSeedCase("the-dying-garden")!.row;
const RIGHT = caseRow.content.solution.culprit_id;
const WRONG = RIGHT === "A" ? "C" : "A";
const klass = { id: "k1", name: "7 Blue", grade: 7 } as ClassRow;

/** Picks are per accusation: "R" is the culprit, "W" is someone else. */
function play(session: string, team: string, names: string[], picks: string[], opts: { klass?: ClassRow; ideas?: StudentPlay["ideas"]; accused?: "R" | "W" } = {}): StudentPlay {
  const events = picks.flatMap((round, a) => [
    ...[...round].map((p, i) => ({ type: "individual_answer", payload: { accusation_id: `a${a}`, nickname: names[i], suspect_id: p === "R" ? RIGHT : WRONG, reason: `${names[i]} ${a}` } })),
    { type: "accusation", payload: { accusation_id: `a${a}`, suspect_id: opts.accused === "W" ? WRONG : RIGHT, cited_clue_ids: [], concept_named: "", explanation: "my words", pasted: false } },
  ]);
  return {
    played: { session: { id: session } as SessionRow, klass: opts.klass ?? klass, caseRow, teams: [], checks: [] },
    team: { id: `${session}${team}`, name: team, members: names.map((nickname) => ({ nickname, role: "detective" })) } as unknown as TeamRow,
    log: events as unknown as EventRow[],
    ideas: opts.ideas ?? [],
  };
}
const find = (rows: ReturnType<typeof studentInsights>, name: string) => rows.filter((r) => r.name.toLowerCase() === name.toLowerCase());

describe("students to help first", () => {
  it("separates a student's own wrong pick from the team's answer", () => {
    const rows = studentInsights([play("s1", "Owls", ["Noor", "Hamid", "Iqra"], ["RRW"])]);
    expect(rows[0]).toMatchObject({ name: "Iqra", need: "own", picks: { right: 0, total: 1 }, lastWrong: { reason: "Iqra 0" } });
    expect(find(rows, "Noor")[0]).toMatchObject({ need: "none", picks: { right: 1, total: 1 }, lastWrong: null });
  });

  it("uses only the pick before the first accusation", () => {
    const rows = studentInsights([play("s1", "Owls", ["Noor", "Hamid"], ["WR", "RR"])]);
    expect(find(rows, "Noor")[0]).toMatchObject({ need: "own", picks: { right: 0, total: 1 } });
  });

  it("follows a name across sessions, and stops listing a student whose newest pick is right", () => {
    const rows = studentInsights([play("s1", "Owls", ["Noor", "Hamid"], ["WR"]), play("s2", "Kites", [" noor", "Hamid"], ["RW"])]);
    expect(rows).toHaveLength(2);
    expect(find(rows, " noor")[0]).toMatchObject({ sessions: 2, need: "none", picks: { right: 1, total: 2 }, teams: ["Kites", "Owls"], latestSessionId: "s2" });
    expect(find(rows, "Hamid")[0]).toMatchObject({ need: "own", picks: { right: 1, total: 2 } });
  });

  it("keeps apart students who share a name, in two teams, one team or two classes", () => {
    const two = studentInsights([play("s1", "Owls", ["Ali", "Noor"], ["WR"]), play("s1", "Kites", ["ali", "Sana"], ["RR"])]);
    expect(find(two, "Ali").map((s) => [s.teams[0], s.need])).toEqual([["Owls", "own"], ["Kites", "none"]]);
    const one = studentInsights([play("s1", "Owls", ["Ali", "Ali"], ["RW"])]);
    expect(one.map((s) => s.picks.right)).toEqual([0, 1]);
    const other = { ...klass, id: "k2" };
    expect(find(studentInsights([play("s1", "Owls", ["Ali", "Noor"], ["RR"]), play("s2", "Owls", ["Ali", "Noor"], ["RR"], { klass: other })]), "Ali")).toHaveLength(2);
  });

  it("labels team evidence as the team's, and the newest evidence on an idea wins", () => {
    const soil = (open: boolean) => ({ ideas: [{ wrongIdea: "soil", open }] });
    const open = studentInsights([play("s1", "Owls", ["Noor", "Hamid"], [], soil(true))]);
    expect(open[0]).toMatchObject({ need: "team", teamIdeas: ["soil"], picks: { right: 0, total: 0 } });
    expect(studentInsights([play("s1", "Owls", ["Noor", "Hamid"], [], soil(true)), play("s2", "Owls", ["Noor", "Hamid"], [], soil(false))])[0]).toMatchObject({ need: "none", teamIdeas: [] });
  });

  it("reads the accusation as the pick of a student who plays alone", () => {
    expect(studentInsights([play("s1", "Solo", ["Zara"], [""], { accused: "W" })])[0]).toMatchObject({ need: "own", lastWrong: { reason: "my words" } });
  });
});
