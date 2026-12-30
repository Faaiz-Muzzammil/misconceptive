import { redirect } from "next/navigation";
import { GameScreen } from "@/components/play/game-screen";
import { currentTeamView } from "@/lib/play/current-team";

export const dynamic = "force-dynamic";

/** The case room. The first view is rendered on the server, so there is no loading flash. */
export default async function CasePage() {
  const view = await currentTeamView();
  if (!view) redirect("/play");
  return <GameScreen initialView={view} />;
}
