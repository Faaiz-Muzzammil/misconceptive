import { assign, fromPromise, setup } from "xstate";
import type { Role, TeamView } from "@/lib/game/view-types";
import { ROLE_ORDER } from "@/lib/game/view-types";
import { type ClientErrorCode, errorCode, playApi } from "@/lib/play/client-api";

/**
 * The join screen. Two modes: a new team (class code, team name, up to three
 * nicknames with roles) or rejoin with a resume code.
 *
 * newTeam.editing ──SUBMIT──▶ newTeam.submitting ──▶ joined
 *       ▲  │ TO_REJOIN                │ error
 *       │  ▼                          ▼
 *   rejoin.editing ◀──────── back to editing with `error`
 */

export const CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/;
export const cleanCodeInput = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);

export interface JoinContext {
  code: string;
  teamName: string;
  nicknames: [string, string, string];
  /** Roles rotate together; nickname i gets roles[i]. */
  roles: [Role, Role, Role];
  resumeCode: string;
  error: ClientErrorCode | null;
  view: TeamView | null;
}

export type JoinEvent =
  | { type: "SET_CODE"; value: string }
  | { type: "SET_NAME"; value: string }
  | { type: "SET_NICKNAME"; index: 0 | 1 | 2; value: string }
  | { type: "ROTATE_ROLES" }
  | { type: "SET_RESUME"; value: string }
  | { type: "SUBMIT" }
  | { type: "TO_REJOIN" }
  | { type: "TO_NEW" };

export function canJoin(c: JoinContext): boolean {
  return CODE_RE.test(c.code) && c.teamName.trim().length > 0 && c.nicknames.some((n) => n.trim().length > 0);
}

export const joinMachine = setup({
  types: {
    context: {} as JoinContext,
    events: {} as JoinEvent,
    input: {} as { code?: string },
  },
  actors: {
    join: fromPromise(async ({ input }: { input: JoinContext }) =>
      playApi.join({
        code: input.code,
        teamName: input.teamName.trim(),
        members: input.nicknames
          .map((nickname, i) => ({ nickname: nickname.trim(), role: input.roles[i] }))
          .filter((m) => m.nickname),
      }),
    ),
    rejoin: fromPromise(async ({ input }: { input: string }) => playApi.rejoin(input)),
  },
  guards: {
    canJoin: ({ context }) => canJoin(context),
    canRejoin: ({ context }) => CODE_RE.test(context.resumeCode),
  },
  actions: {
    clearError: assign({ error: null }),
  },
}).createMachine({
  id: "join",
  context: ({ input }) => ({
    code: cleanCodeInput(input.code ?? ""),
    teamName: "",
    nicknames: ["", "", ""],
    roles: [...ROLE_ORDER] as [Role, Role, Role],
    resumeCode: "",
    error: null,
    view: null,
  }),
  initial: "newTeam",
  states: {
    newTeam: {
      initial: "editing",
      on: { TO_REJOIN: { target: "rejoin", actions: "clearError" } },
      states: {
        editing: {
          on: {
            SET_CODE: { actions: assign({ code: ({ event }) => cleanCodeInput(event.value), error: null }) },
            SET_NAME: { actions: assign({ teamName: ({ event }) => event.value.slice(0, 40), error: null }) },
            SET_NICKNAME: {
              actions: assign({
                nicknames: ({ context, event }) => {
                  const next = [...context.nicknames] as JoinContext["nicknames"];
                  next[event.index] = event.value.slice(0, 20);
                  return next;
                },
              }),
            },
            ROTATE_ROLES: {
              actions: assign({ roles: ({ context }) => [context.roles[2], context.roles[0], context.roles[1]] as JoinContext["roles"] }),
            },
            SUBMIT: { guard: "canJoin", target: "submitting", actions: "clearError" },
          },
        },
        submitting: {
          invoke: {
            src: "join",
            input: ({ context }) => context,
            onDone: { target: "#join.joined", actions: assign({ view: ({ event }) => event.output.view }) },
            onError: { target: "editing", actions: assign({ error: ({ event }) => errorCode(event.error) }) },
          },
        },
      },
    },
    rejoin: {
      initial: "editing",
      on: { TO_NEW: { target: "newTeam", actions: "clearError" } },
      states: {
        editing: {
          on: {
            SET_RESUME: { actions: assign({ resumeCode: ({ event }) => cleanCodeInput(event.value), error: null }) },
            SUBMIT: { guard: "canRejoin", target: "submitting", actions: "clearError" },
          },
        },
        submitting: {
          invoke: {
            src: "rejoin",
            input: ({ context }) => context.resumeCode,
            onDone: { target: "#join.joined", actions: assign({ view: ({ event }) => event.output.view }) },
            onError: { target: "editing", actions: assign({ error: ({ event }) => errorCode(event.error) }) },
          },
        },
      },
    },
    joined: { type: "final" },
  },
});

