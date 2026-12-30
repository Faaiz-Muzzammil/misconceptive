import type { SnapshotFrom } from "xstate";
import type { GameEvent, gameMachine } from "@/lib/machines/game";

/** Props every game screen gets: the machine snapshot and its send. */
export interface ScreenProps {
  state: SnapshotFrom<typeof gameMachine>;
  send: (event: GameEvent) => void;
}

export const clueNumber = (id: string) => id.replace(/^c/, "").padStart(2, "0");
