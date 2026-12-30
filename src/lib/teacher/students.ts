import type { EventRow, TeamRow } from "@/lib/domain";
import type { PlayedSession } from "./insights";

/**
 * Who to talk to first, by name. Students have no accounts, so a student is
 * a first name inside one class, and only two things are known about them:
 *   1. Their own pick: before the team accuses, each student chooses a
 *      suspect and may write a reason. This is the only individual evidence.
 *   2. What their team still believes. Shared by the whole team, so it is
 *      always labelled as the team's and never as the student's.
 * Pure, so every name on the dashboard is unit tested.
 */

export interface StudentPlay {
  played: PlayedSession;
  team: TeamRow;
  log: EventRow[];
  /** Wrong ideas this team has evidence about, and whether it still shows each one. */
  ideas: { wrongIdea: string; open: boolean }[];
}

/** own: their own picks were wrong · team: only their team shows a wrong idea · none: nothing stands out. */
export type StudentNeed = "own" | "team" | "none";

export interface StudentInsight {
  key: string;
  name: string;
  classId: string;
  className: string;
  /** Team names, newest first. */
  teams: string[];
  sessions: number;
  need: StudentNeed;
  /** Their own first pick in each case that recorded one. */
  picks: { right: number; total: number };
  lastWrong: { caseTitle: string; suspect: string; reason: string } | null;
  /** Wrong ideas their teams still show, from the newest evidence on each idea. */
  teamIdeas: string[];
  latestSessionId: string;
}

const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();
const RANK: Record<StudentNeed, number> = { own: 0, team: 1, none: 2 };

/** Plays must be oldest first. */
export function studentInsights(plays: StudentPlay[]): StudentInsight[] {
  // Two students with one name in the same session are different people. That name is then kept apart by team.
  const holders = new Map<string, string>();
  const shared = new Set<string>();
  for (const { played, team } of plays) {
    for (const m of team.members) {
      const at = `${played.session.id}|${norm(m.nickname)}`;
      const holder = holders.get(at);
      if (holder && holder !== team.id) shared.add(`${played.klass.id}|${norm(m.nickname)}`);
      holders.set(at, team.id);
    }
  }

  const students = new Map<string, Omit<StudentInsight, "need" | "teamIdeas"> & { lastPickRight: boolean | null; ideas: Map<string, boolean> }>();
  for (const play of plays) {
    const { played, team } = play;
    const { klass, caseRow } = played;
    const nth = new Map<string, number>();
    for (const member of team.members) {
      const name = norm(member.nickname);
      const n = nth.get(name) ?? 0;
      nth.set(name, n + 1);
      const base = `${klass.id}|${name}`;
      const key = `${base}${shared.has(base) ? `|${norm(team.name)}` : ""}${n ? `|${n + 1}` : ""}`;

      const s = students.get(key) ?? {
        key,
        name: member.nickname,
        classId: klass.id,
        className: klass.name,
        teams: [],
        sessions: 0,
        picks: { right: 0, total: 0 },
        lastWrong: null,
        latestSessionId: played.session.id,
        lastPickRight: null,
        ideas: new Map<string, boolean>(),
      };
      students.set(key, s);
      s.name = member.nickname;
      s.sessions += 1;
      s.teams = [team.name, ...s.teams.filter((x) => x !== team.name)];
      s.latestSessionId = played.session.id;
      for (const i of play.ideas) s.ideas.set(i.wrongIdea, i.open);

      const pick = firstPick(play, name, n);
      if (!pick) continue;
      const right = pick.suspectId === caseRow.content.solution.culprit_id;
      s.picks.total += 1;
      s.lastPickRight = right;
      if (right) s.picks.right += 1;
      else {
        const suspect = caseRow.content.suspects.find((x) => x.id === pick.suspectId)?.name ?? pick.suspectId;
        s.lastWrong = { caseTitle: caseRow.title, suspect, reason: pick.reason.trim() };
      }
    }
  }

  return [...students.values()]
    .map(({ lastPickRight, ideas, ...s }): StudentInsight => {
      const teamIdeas = [...ideas].flatMap(([idea, open]) => (open ? [idea] : []));
      // The newest pick counts most, so a student who has since got it right is not listed for one old miss.
      const own = lastPickRight === false || s.picks.right * 2 < s.picks.total;
      return { ...s, teamIdeas, need: own ? "own" : teamIdeas.length ? "team" : "none" };
    })
    .sort(
      (a, b) =>
        RANK[a.need] - RANK[b.need] ||
        b.picks.total - b.picks.right - (a.picks.total - a.picks.right) ||
        b.teamIdeas.length - a.teamIdeas.length ||
        a.name.localeCompare(b.name) ||
        a.key.localeCompare(b.key),
    );
}

/** The pick before the first accusation. Later picks follow feedback, so they say less about the student. */
function firstPick({ team, log }: StudentPlay, name: string, nth: number): { suspectId: string; reason: string } | null {
  for (const e of log) {
    if (e.type !== "accusation") continue;
    const id = e.payload.accusation_id;
    // A student playing alone skips the picks, so the accusation is their own.
    if (team.members.length === 1) return { suspectId: e.payload.suspect_id, reason: e.payload.explanation };
    const mine = log.flatMap((x) => (x.type === "individual_answer" && x.payload.accusation_id === id && norm(x.payload.nickname) === name ? [x.payload] : []));
    return mine[nth] ? { suspectId: mine[nth].suspect_id, reason: mine[nth].reason } : null;
  }
  return null;
}
