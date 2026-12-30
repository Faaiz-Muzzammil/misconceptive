import { redirect } from "next/navigation";
import { JoinScreen } from "@/components/play/join-screen";
import { currentTeamView } from "@/lib/play/current-team";

export const dynamic = "force-dynamic";

/** Join a case. A device that already has a team goes straight back in. */
export default async function PlayPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  if (await currentTeamView()) redirect("/play/case");
  const { code } = await searchParams;

  return <JoinScreen initialCode={code} />;
}
