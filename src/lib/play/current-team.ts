import "server-only";
import { cookies } from "next/headers";
import { GameError, getTeamView } from "@/lib/game/engine";
import type { TeamView } from "@/lib/game/view-types";
import { openTeamCookie, TEAM_COOKIE } from "./team-cookie";

/** The signed in team's view for server pages, or null when there is none. */
export async function currentTeamView(): Promise<TeamView | null> {
  const id = openTeamCookie((await cookies()).get(TEAM_COOKIE)?.value);
  if (!id) return null;
  try {
    return await getTeamView(id);
  } catch (e) {
    if (e instanceof GameError && e.code === "not_joined") return null;
    throw e;
  }
}
