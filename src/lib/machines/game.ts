import { assign, fromPromise, setup } from "xstate";
import type { SuspectId } from "@/lib/case/schema";
import type { TeamView } from "@/lib/game/view-types";
import { type ClientErrorCode, errorCode, playApi } from "@/lib/play/client-api";

/**
 * The student game. Every screen is a state here; the server's TeamView is
 * the only data, refreshed from each API reply.
 *
 *  route ─▶ preCheck ─▶ briefing ─▶ investigating ─▶ accusing ─▶ result
 *                                     │ hub                         │
 *                                     │ chat (idle/sending/failed)  ├─▶ investigating (retry left)
 *                                     │   (switch suspect from idle)  │
 *                                     │ gate (idle/checking/        ├─▶ postCheck ─▶ debrief
 *                                     │   answered/opened/failed)   └─▶ debrief
 *                                     │ hinting
 *  any call answering "not joined" ─▶ lost
 *
 *  SYNC brings a polled view (teacher pause, end, pushed hints). An older
 *  view than the one held is ignored. When the teacher ends the case, the
 *  playing states re-route to the last check or the debrief. Pause itself
 *  lives in the session watch machine, so a pause never loses a half
 *  written accusation.
 */

export type Tab = "suspects" | "clues" | "notebook";

export interface Vote {
  nickname: string;
  suspectId: SuspectId;
  reason: string;
}

export interface AccusationDraft {
  votes: Vote[];
  suspectId: SuspectId | null;
  clueIds: string[];
  concept: string;
  explanation: string;
  pasted: boolean;
}

export interface GameContext {
  view: TeamView;
  tab: Tab;
  suspectId: SuspectId | null;
  clueId: string | null;
  /** The question being sent, kept for a retry. */
  pendingQuestion: string;
  pendingGateAnswer: string;
  gateResult: { verdict: "correct" | "partial" | "incorrect"; nudge: string | null } | null;
  lastHint: string | null;
  /** The screen the team last went back from, so Forward can reopen it. */
  ahead: "chat" | "gate" | null;
  checkAnswers: Record<string, { answer_id?: string; reason_id?: string }>;
  draft: AccusationDraft;
  error: ClientErrorCode | null;
}

export type GameEvent =
  | { type: "SYNC"; view: TeamView }
  | { type: "START" }
  | { type: "TAB"; tab: Tab }
  | { type: "OPEN_CHAT"; suspectId: SuspectId }
  | { type: "OPEN_GATE"; clueId: string }
  | { type: "BACK" }
  | { type: "FORWARD" }
  | { type: "SEND"; text: string }
  | { type: "GATE_SUBMIT"; answer: string }
  | { type: "RETRY" }
  | { type: "ONLINE" }
  | { type: "EDIT" }
  | { type: "HINT" }
  | { type: "DISMISS" }
  | { type: "ACCUSE" }
  | { type: "CANCEL" }
  | { type: "VOTE"; suspectId: SuspectId; reason: string }
  | { type: "SET_SUSPECT"; suspectId: SuspectId }
  | { type: "TOGGLE_CLUE"; clueId: string }
  | { type: "SET_CONCEPT"; value: string }
  | { type: "SET_EXPLANATION"; value: string }
  | { type: "PASTED" }
  | { type: "REVIEW" }
  | { type: "SUBMIT" }
  | { type: "CONTINUE" }
  | { type: "CHECK_ANSWER"; questionId: string; kind: "answer" | "reason"; optionId: string };

const emptyDraft = (): AccusationDraft => ({ votes: [], suspectId: null, clueIds: [], concept: "", explanation: "", pasted: false });

/** Errors worth an automatic or one tap retry. Others are final answers. */
export const RETRYABLE: ClientErrorCode[] = ["offline", "ai_unavailable", "server", "rate_limited"];

export const MAX_CITED_CLUES = 3;

export function draftReady(d: AccusationDraft): boolean {
  return d.suspectId !== null && d.clueIds.length > 0 && d.concept.trim().length >= 2 && d.explanation.trim().length > 0;
}

/** The suspect more than half the team voted for, or null when there is no clear majority. */
export function majorityOf(votes: readonly Vote[]): SuspectId | null {
  const counts = new Map<SuspectId, number>();
  for (const v of votes) counts.set(v.suspectId, (counts.get(v.suspectId) ?? 0) + 1);
  for (const [id, n] of counts) if (n * 2 > votes.length) return id;
  return null;
}

/** Forward reopens the last conversation, or the last clue while it is still locked. */
export function canStepForward(c: GameContext): boolean {
  if (c.ahead === "gate") return c.view.case.clues.some((x) => x.id === c.clueId && x.state === "locked");
  return c.ahead === "chat" && c.suspectId !== null;
}

export function isFresh(v: TeamView): boolean {
  return v.questionsUsed === 0 && v.accusations.length === 0 && v.hints.length === 0 && !Object.keys(v.gateAttempts).length;
}

export const gameMachine = setup({
  types: {
    context: {} as GameContext,
    events: {} as GameEvent,
    input: {} as { view: TeamView },
  },
  actors: {
    ask: fromPromise(async ({ input }: { input: { suspectId: SuspectId; question: string } }) => playApi.ask(input.suspectId, input.question)),
    gate: fromPromise(async ({ input }: { input: { clueId: string; answer: string } }) => playApi.gate(input.clueId, input.answer)),
    hint: fromPromise(async () => playApi.hint()),
    accuse: fromPromise(async ({ input }: { input: AccusationDraft }) =>
      playApi.accuse({
        suspectId: input.suspectId!,
        citedClueIds: input.clueIds,
        conceptNamed: input.concept.trim(),
        explanation: input.explanation.trim(),
        pasted: input.pasted,
        votes: input.votes,
      }),
    ),
    check: fromPromise(async ({ input }: { input: { phase: "pre" | "post"; answers: GameContext["checkAnswers"] } }) =>
      playApi.check({
        phase: input.phase,
        answers: Object.entries(input.answers).map(([question_id, a]) => ({ question_id, answer_id: a.answer_id ?? "", reason_id: a.reason_id ?? "" })),
      }),
    ),
  },
  guards: {
    stagePre: ({ context }) => context.view.stage === "pre_check",
    stagePost: ({ context }) => context.view.stage === "post_check",
    stageDone: ({ context }) => context.view.stage === "done",
    stageInvestigating: ({ context }) => context.view.stage === "investigating",
    isLive: ({ context }) => context.view.session.status === "live",
    endedBySync: ({ context, event }) =>
      event.type === "SYNC" && event.view.version >= context.view.version && event.view.session.status === "ended" && event.view.stage !== "investigating",
    fresh: ({ context }) => isFresh(context.view),
    canAsk: ({ context, event }) => event.type === "SEND" && event.text.trim().length > 0 && context.view.questionsLeft > 0,
    canGate: ({ event }) => event.type === "GATE_SUBMIT" && event.answer.trim().length > 0,
    gateLocked: ({ context, event }) =>
      event.type === "OPEN_GATE" && context.view.case.clues.some((c) => c.id === event.clueId && c.state === "locked"),
    forwardToChat: ({ context }) => context.ahead === "chat" && canStepForward(context),
    forwardToGate: ({ context }) => context.ahead === "gate" && canStepForward(context),
    hintsLeft: ({ context }) => context.view.hintsLeft > 0,
    canAccuse: ({ context }) => context.view.accusationsLeft > 0 && context.view.stage === "investigating",
    soloTeam: ({ context }) => context.view.team.members.length <= 1,
    lastVote: ({ context }) => context.draft.votes.length + 1 >= context.view.team.members.length,
    draftReady: ({ context }) => draftReady(context.draft),
    checkComplete: ({ context }) =>
      !!context.view.check &&
      context.view.check.questions.every((q) => context.checkAnswers[q.id]?.answer_id && context.checkAnswers[q.id]?.reason_id),
    gateCorrect: ({ event }) => (event as unknown as { output: { verdict: string } }).output.verdict === "correct",
    notJoined: ({ event }) => errorCode((event as unknown as { error: unknown }).error) === "not_joined",
    retryable: ({ event }) => RETRYABLE.includes(errorCode((event as unknown as { error: unknown }).error)),
  },
  actions: {
    /** Every API reply carries the fresh TeamView. */
    applyView: assign({ view: ({ event }) => (event as unknown as { output: { view: TeamView } }).output.view }),
    /** A polled view, only if it is not older than the one held. */
    applySync: assign({
      view: ({ context, event }) => (event.type === "SYNC" && event.view.version >= context.view.version ? event.view : context.view),
    }),
    setError: assign({ error: ({ event }) => errorCode((event as unknown as { error: unknown }).error) }),
    clearError: assign({ error: null }),
    resetDraft: assign({ draft: emptyDraft }),
  },
}).createMachine({
  id: "game",
  context: ({ input }) => ({
    view: input.view,
    tab: "suspects",
    suspectId: null,
    clueId: null,
    pendingQuestion: "",
    pendingGateAnswer: "",
    gateResult: null,
    lastHint: null,
    ahead: null,
    checkAnswers: {},
    draft: emptyDraft(),
    error: null,
  }),
  initial: "route",
  on: { SYNC: { actions: "applySync" } },
  states: {
    route: {
      always: [
        { guard: "stagePre", target: "preCheck" },
        { guard: "stagePost", target: "postCheck" },
        { guard: "stageDone", target: "debrief" },
        { guard: "fresh", target: "briefing" },
        { target: "investigating" },
      ],
    },

    preCheck: {
      initial: "filling",
      states: {
        filling: {
          on: {
            CHECK_ANSWER: {
              actions: assign({
                checkAnswers: ({ context, event }) => ({
                  ...context.checkAnswers,
                  [event.questionId]: { ...context.checkAnswers[event.questionId], [`${event.kind}_id`]: event.optionId },
                }),
                error: null,
              }),
            },
            SUBMIT: { guard: "checkComplete", target: "submitting" },
          },
        },
        submitting: {
          invoke: {
            src: "check",
            input: ({ context }) => ({ phase: "pre" as const, answers: context.checkAnswers }),
            onDone: { target: "#game.briefing", actions: ["applyView", assign({ checkAnswers: {} }), "clearError"] },
            onError: [
              { guard: "notJoined", target: "#game.lost" },
              { target: "filling", actions: "setError" },
            ],
          },
        },
      },
    },

    briefing: {
      on: {
        START: { guard: "isLive", target: "investigating" },
        SYNC: [{ guard: "endedBySync", target: "route", actions: "applySync" }, { actions: "applySync" }],
      },
    },

    investigating: {
      initial: "hub",
      on: {
        DISMISS: { actions: "clearError" },
        SYNC: [{ guard: "endedBySync", target: "route", actions: ["applySync", "clearError"] }, { actions: "applySync" }],
      },
      states: {
        hub: {
          on: {
            TAB: { actions: assign({ tab: ({ event }) => event.tab, lastHint: null }) },
            OPEN_CHAT: { target: "chat", actions: [assign({ suspectId: ({ event }) => event.suspectId }), "clearError"] },
            OPEN_GATE: {
              guard: "gateLocked",
              target: "gate",
              actions: [assign({ clueId: ({ event }) => event.clueId, gateResult: null, pendingGateAnswer: "" }), "clearError"],
            },
            FORWARD: [
              { guard: "forwardToChat", target: "chat", actions: "clearError" },
              { guard: "forwardToGate", target: "gate", actions: [assign({ gateResult: null, pendingGateAnswer: "" }), "clearError"] },
            ],
            HINT: { guard: "hintsLeft", target: "hinting" },
            ACCUSE: { guard: "canAccuse", target: "#game.accusing" },
          },
        },

        chat: {
          initial: "idle",
          on: { BACK: { target: "hub", actions: [assign({ ahead: "chat" }), "clearError"] } },
          states: {
            idle: {
              on: {
                SEND: { guard: "canAsk", target: "sending", actions: [assign({ pendingQuestion: ({ event }) => event.text.trim() }), "clearError"] },
                // A broken story offers the accusation right from the chat.
                ACCUSE: { guard: "canAccuse", target: "#game.accusing" },
                // Move straight to another suspect without going back to the case room.
                OPEN_CHAT: {
                  target: "#game.investigating.chat",
                  reenter: true,
                  actions: [assign({ suspectId: ({ event }) => event.suspectId }), "clearError"],
                },
              },
            },
            sending: {
              invoke: {
                src: "ask",
                input: ({ context }) => ({ suspectId: context.suspectId!, question: context.pendingQuestion }),
                onDone: { target: "idle", actions: ["applyView", assign({ pendingQuestion: "" })] },
                onError: [
                  { guard: "notJoined", target: "#game.lost" },
                  { guard: "retryable", target: "failed", actions: "setError" },
                  { target: "idle", actions: ["setError", assign({ pendingQuestion: "" })] },
                ],
              },
            },
            failed: {
              on: {
                RETRY: { target: "sending", actions: "clearError" },
                ONLINE: { target: "sending", actions: "clearError" },
                EDIT: { target: "idle", actions: ["clearError"] },
              },
            },
          },
        },

        gate: {
          initial: "idle",
          on: { BACK: { target: "hub", actions: [assign({ ahead: "gate" }), "clearError"] } },
          states: {
            idle: {
              on: {
                GATE_SUBMIT: { guard: "canGate", target: "checking", actions: [assign({ pendingGateAnswer: ({ event }) => event.answer.trim() }), "clearError"] },
              },
            },
            checking: {
              invoke: {
                src: "gate",
                input: ({ context }) => ({ clueId: context.clueId!, answer: context.pendingGateAnswer }),
                onDone: [
                  {
                    guard: "gateCorrect",
                    target: "opened",
                    actions: ["applyView", assign({ gateResult: ({ event }) => ({ verdict: event.output.verdict, nudge: event.output.nudge }) })],
                  },
                  {
                    target: "answered",
                    actions: ["applyView", assign({ gateResult: ({ event }) => ({ verdict: event.output.verdict, nudge: event.output.nudge }) })],
                  },
                ],
                onError: [
                  { guard: "notJoined", target: "#game.lost" },
                  { guard: "retryable", target: "failed", actions: "setError" },
                  { target: "idle", actions: "setError" },
                ],
              },
            },
            answered: {
              on: {
                GATE_SUBMIT: { guard: "canGate", target: "checking", actions: [assign({ pendingGateAnswer: ({ event }) => event.answer.trim() }), "clearError"] },
              },
            },
            opened: {
              on: {
                OPEN_CHAT: { target: "#game.investigating.chat", actions: [assign({ suspectId: ({ event }) => event.suspectId }), "clearError"] },
              },
            },
            failed: {
              on: {
                RETRY: { target: "checking", actions: "clearError" },
                ONLINE: { target: "checking", actions: "clearError" },
                EDIT: { target: "idle", actions: "clearError" },
              },
            },
          },
        },

        hinting: {
          invoke: {
            src: "hint",
            onDone: { target: "hub", actions: ["applyView", assign({ lastHint: ({ event }) => event.output.hint, tab: "clues" })] },
            onError: [
              { guard: "notJoined", target: "#game.lost" },
              { target: "hub", actions: "setError" },
            ],
          },
        },
      },
    },

    accusing: {
      entry: ["resetDraft", "clearError", assign({ ahead: null })],
      initial: "start",
      on: {
        CANCEL: { target: "investigating", actions: "resetDraft" },
        SYNC: [{ guard: "endedBySync", target: "route", actions: ["applySync", "resetDraft", "clearError"] }, { actions: "applySync" }],
      },
      states: {
        start: {
          always: [{ guard: "soloTeam", target: "form" }, { target: "votes" }],
        },
        votes: {
          on: {
            VOTE: [
              {
                guard: "lastVote",
                target: "form",
                actions: assign({
                  draft: ({ context, event }) => {
                    const votes = [...context.draft.votes, { nickname: context.view.team.members[context.draft.votes.length].nickname, suspectId: event.suspectId, reason: event.reason.trim() }];
                    // A clear majority starts the form on that suspect; the team can still change it.
                    return { ...context.draft, votes, suspectId: majorityOf(votes) };
                  },
                }),
              },
              {
                actions: assign({
                  draft: ({ context, event }) => ({
                    ...context.draft,
                    votes: [...context.draft.votes, { nickname: context.view.team.members[context.draft.votes.length].nickname, suspectId: event.suspectId, reason: event.reason.trim() }],
                  }),
                }),
              },
            ],
          },
        },
        form: {
          on: {
            SET_SUSPECT: { actions: assign({ draft: ({ context, event }) => ({ ...context.draft, suspectId: event.suspectId }) }) },
            TOGGLE_CLUE: {
              actions: assign({
                draft: ({ context, event }) => {
                  const has = context.draft.clueIds.includes(event.clueId);
                  if (!has && context.draft.clueIds.length >= MAX_CITED_CLUES) return context.draft;
                  return { ...context.draft, clueIds: has ? context.draft.clueIds.filter((id) => id !== event.clueId) : [...context.draft.clueIds, event.clueId] };
                },
              }),
            },
            SET_CONCEPT: { actions: assign({ draft: ({ context, event }) => ({ ...context.draft, concept: event.value.slice(0, 80) }) }) },
            SET_EXPLANATION: { actions: assign({ draft: ({ context, event }) => ({ ...context.draft, explanation: event.value.slice(0, 600) }) }) },
            PASTED: { actions: assign({ draft: ({ context }) => ({ ...context.draft, pasted: true }) }) },
            REVIEW: { guard: "draftReady", target: "confirm" },
          },
        },
        confirm: {
          on: {
            EDIT: { target: "form", actions: "clearError" },
            SUBMIT: { target: "submitting", actions: "clearError" },
            ONLINE: { target: "submitting", actions: "clearError" },
          },
        },
        submitting: {
          invoke: {
            src: "accuse",
            input: ({ context }) => context.draft,
            onDone: { target: "#game.result", actions: ["applyView", "resetDraft"] },
            onError: [
              { guard: "notJoined", target: "#game.lost" },
              { target: "confirm", actions: "setError" },
            ],
          },
        },
      },
    },

    result: {
      on: {
        CONTINUE: [
          { guard: "stageInvestigating", target: "investigating" },
          { guard: "stagePost", target: "postCheck" },
          { target: "debrief" },
        ],
      },
    },

    postCheck: {
      initial: "filling",
      states: {
        filling: {
          on: {
            CHECK_ANSWER: {
              actions: assign({
                checkAnswers: ({ context, event }) => ({
                  ...context.checkAnswers,
                  [event.questionId]: { ...context.checkAnswers[event.questionId], [`${event.kind}_id`]: event.optionId },
                }),
                error: null,
              }),
            },
            SUBMIT: { guard: "checkComplete", target: "submitting" },
          },
        },
        submitting: {
          invoke: {
            src: "check",
            input: ({ context }) => ({ phase: "post" as const, answers: context.checkAnswers }),
            onDone: { target: "#game.debrief", actions: ["applyView", assign({ checkAnswers: {} }), "clearError"] },
            onError: [
              { guard: "notJoined", target: "#game.lost" },
              { target: "filling", actions: "setError" },
            ],
          },
        },
      },
    },

    debrief: {},

    /** The server no longer knows this device's team (for example after a server restart in local mode). */
    lost: {},
  },
});
