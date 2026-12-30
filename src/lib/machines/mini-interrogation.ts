import { assign, setup } from "xstate";

/**
 * The homepage mini interrogation (section 04, "The twist").
 *
 * lie ──FIND_CLUE──▶ reply ──PICK(correct)──▶ caught
 *                      │                        ▲
 *                      └─PICK(wrong)─▶ wrong ───┘ (PICK again)
 *
 * RESET from any state returns to `lie`. The machine holds no copy: the UI
 * passes in which reply id is the correct one.
 */
export interface MiniInterrogationContext {
  correctId: string;
  /** Wrong replies already tried, in order. */
  tried: string[];
  /** The reply picked most recently. */
  picked: string | null;
}

export type MiniInterrogationEvent = { type: "FIND_CLUE" } | { type: "PICK"; id: string } | { type: "RESET" };

export const miniInterrogationMachine = setup({
  types: {
    context: {} as MiniInterrogationContext,
    events: {} as MiniInterrogationEvent,
    input: {} as { correctId: string },
  },
  guards: {
    isCorrect: ({ context, event }) => event.type === "PICK" && event.id === context.correctId,
  },
  actions: {
    recordPick: assign({
      picked: ({ event }) => (event.type === "PICK" ? event.id : null),
    }),
    recordWrong: assign({
      picked: ({ event }) => (event.type === "PICK" ? event.id : null),
      tried: ({ context, event }) =>
        event.type === "PICK" && !context.tried.includes(event.id) ? [...context.tried, event.id] : context.tried,
    }),
    clear: assign({ tried: () => [], picked: () => null }),
  },
}).createMachine({
  id: "miniInterrogation",
  context: ({ input }) => ({ correctId: input.correctId, tried: [], picked: null }),
  initial: "lie",
  on: {
    RESET: { target: ".lie", actions: "clear" },
  },
  states: {
    lie: {
      on: { FIND_CLUE: "reply" },
    },
    reply: {
      on: {
        PICK: [
          { guard: "isCorrect", target: "caught", actions: "recordPick" },
          { target: "wrong", actions: "recordWrong" },
        ],
      },
    },
    wrong: {
      on: {
        PICK: [
          { guard: "isCorrect", target: "caught", actions: "recordPick" },
          { target: "wrong", reenter: true, actions: "recordWrong" },
        ],
      },
    },
    caught: {},
  },
});
