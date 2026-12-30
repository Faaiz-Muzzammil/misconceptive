import { assign, setup } from "xstate";
import type { LiveStatus, TeamView } from "@/lib/game/view-types";

/**
 * What the teacher is doing to the session, as one team's device sees it.
 * Side state of the game (brief section 8: paused_by_teacher). Kept apart
 * from the game machine so a pause covers the screen without throwing away
 * what the team was doing underneath.
 *
 *   lobby ─▶ live ⇄ paused ─▶ ended
 *
 * It also notices new teacher hints and holds one to announce.
 */

export interface WatchContext {
  status: LiveStatus;
  hintsSeen: number;
  /** The newest teacher hint, until the team dismisses it. */
  newHint: string | null;
}

export type WatchEvent = { type: "VIEW"; view: TeamView } | { type: "DISMISS_HINT" };

export const sessionWatchMachine = setup({
  types: {
    context: {} as WatchContext,
    events: {} as WatchEvent,
    input: {} as { view: TeamView },
  },
  guards: {
    isLobby: ({ context }) => context.status === "lobby",
    isPaused: ({ context }) => context.status === "paused",
    isEnded: ({ context }) => context.status === "ended",
  },
}).createMachine({
  id: "sessionWatch",
  context: ({ input }) => ({ status: input.view.session.status, hintsSeen: input.view.teacherHints.length, newHint: null }),
  initial: "route",
  on: {
    VIEW: {
      target: ".route",
      actions: assign(({ context, event }) => {
        const hints = event.view.teacherHints;
        const fresh = hints.length > context.hintsSeen;
        return {
          status: event.view.session.status,
          hintsSeen: Math.max(context.hintsSeen, hints.length),
          newHint: fresh ? hints[hints.length - 1] : context.newHint,
        };
      }),
    },
    DISMISS_HINT: { actions: assign({ newHint: null }) },
  },
  states: {
    route: {
      always: [
        { guard: "isLobby", target: "lobby" },
        { guard: "isPaused", target: "paused" },
        { guard: "isEnded", target: "ended" },
        { target: "live" },
      ],
    },
    lobby: {},
    live: {},
    paused: {},
    ended: {},
  },
});
