import { and, assign, fromPromise, setup } from "xstate";
import type { SessionStatus } from "@/lib/domain";
import type { ActionResult, LiveSnapshot, TeacherErrorCode } from "@/lib/teacher/types";

/**
 * The teacher's live session page (brief section 8, session machine).
 *
 *   draft ─▶ ready      the "Run a case" page: pick a class, a case, settings
 *   lobby ─▶ live ⇄ paused ─▶ ended ─▶ report_ready     this machine
 *
 * Two regions run side by side:
 *   control  follows the server status and sends start, pause, resume, end
 *            (end asks first) and the report request.
 *   hint     pushing a hint to every team never blocks the controls.
 *
 * SNAPSHOT brings a polled LiveSnapshot. Calls go through actors the page
 * provides (server actions), so tests run the machine with fakes.
 */

export type ControlAction = "start" | "pause" | "resume" | "end";

export interface TeacherSessionContext {
  sessionId: string;
  snapshot: LiveSnapshot;
  error: TeacherErrorCode | null;
  hintDraft: string;
  hintError: TeacherErrorCode | null;
  /** How many teams got the last pushed hint. */
  hintSentTo: number | null;
  /** The last poll failed: the page shows the last good snapshot and says so. */
  stale: boolean;
}

export type TeacherSessionEvent =
  | { type: "SNAPSHOT"; snapshot: LiveSnapshot }
  | { type: "POLL_FAILED" }
  | { type: "START" }
  | { type: "PAUSE" }
  | { type: "RESUME" }
  | { type: "END" }
  | { type: "CONFIRM" }
  | { type: "CANCEL" }
  | { type: "WRITE_REPORT" }
  | { type: "HINT_TEXT"; text: string }
  | { type: "PUSH_HINT" }
  | { type: "HINT_DONE" };

const withStatus = (s: LiveSnapshot, status: SessionStatus): LiveSnapshot => ({ ...s, session: { ...s.session, status, hasReport: status === "report_ready" || s.session.hasReport } });

export const teacherSessionMachine = setup({
  types: {
    context: {} as TeacherSessionContext,
    events: {} as TeacherSessionEvent,
    input: {} as { snapshot: LiveSnapshot },
  },
  actors: {
    control: fromPromise<ActionResult<{ status: SessionStatus }>, { sessionId: string; action: ControlAction }>(async () => {
      throw new Error("Provide the control actor.");
    }),
    writeReport: fromPromise<ActionResult<{ status: SessionStatus }>, { sessionId: string }>(async () => {
      throw new Error("Provide the writeReport actor.");
    }),
    pushHint: fromPromise<ActionResult<number>, { sessionId: string; text: string }>(async () => {
      throw new Error("Provide the pushHint actor.");
    }),
  },
  guards: {
    is: ({ context }, status: SessionStatus) => context.snapshot.session.status === status,
    hintReady: ({ context }) => context.hintDraft.trim().length > 0 && context.hintDraft.length <= 200,
    running: ({ context }) => ["lobby", "live", "paused"].includes(context.snapshot.session.status),
  },
  actions: {
    takeSnapshot: assign({ snapshot: ({ event }) => (event as Extract<TeacherSessionEvent, { type: "SNAPSHOT" }>).snapshot, stale: false }),
  },
}).createMachine({
  id: "teacherSession",
  type: "parallel",
  context: ({ input }) => ({ sessionId: input.snapshot.session.id, snapshot: input.snapshot, error: null, hintDraft: "", hintError: null, hintSentTo: null, stale: false }),
  on: { POLL_FAILED: { actions: assign({ stale: true }) } },
  states: {
    control: {
      initial: "route",
      on: { SNAPSHOT: { actions: "takeSnapshot" } },
      states: {
        route: {
          always: [
            { guard: { type: "is", params: "lobby" }, target: "lobby" },
            { guard: { type: "is", params: "paused" }, target: "paused" },
            { guard: { type: "is", params: "ended" }, target: "ended" },
            { guard: { type: "is", params: "report_ready" }, target: "reportReady" },
            { target: "live" },
          ],
        },
        lobby: {
          on: {
            SNAPSHOT: { target: "route", actions: "takeSnapshot" },
            START: { target: "sending", actions: assign({ error: null }) },
            END: "confirmingEnd",
          },
        },
        live: {
          on: {
            SNAPSHOT: { target: "route", actions: "takeSnapshot" },
            PAUSE: { target: "sending", actions: assign({ error: null }) },
            END: "confirmingEnd",
          },
        },
        paused: {
          on: {
            SNAPSHOT: { target: "route", actions: "takeSnapshot" },
            RESUME: { target: "sending", actions: assign({ error: null }) },
            END: "confirmingEnd",
          },
        },
        confirmingEnd: {
          on: {
            CONFIRM: { target: "sending", actions: assign({ error: null }) },
            CANCEL: "route",
          },
        },
        sending: {
          invoke: {
            src: "control",
            input: ({ context, event }) => ({
              sessionId: context.sessionId,
              action: (event.type === "CONFIRM" ? "end" : event.type.toLowerCase()) as ControlAction,
            }),
            onDone: {
              target: "route",
              actions: assign(({ context, event }) =>
                event.output.ok ? { snapshot: withStatus(context.snapshot, event.output.data.status), error: null } : { error: event.output.code },
              ),
            },
            onError: { target: "route", actions: assign({ error: "offline" as const }) },
          },
        },
        ended: {
          on: {
            SNAPSHOT: { target: "route", actions: "takeSnapshot" },
            WRITE_REPORT: { target: "writingReport", actions: assign({ error: null }) },
          },
        },
        writingReport: {
          invoke: {
            src: "writeReport",
            input: ({ context }) => ({ sessionId: context.sessionId }),
            onDone: {
              target: "route",
              actions: assign(({ context, event }) =>
                event.output.ok ? { snapshot: withStatus(context.snapshot, event.output.data.status), error: null } : { error: event.output.code },
              ),
            },
            onError: { target: "route", actions: assign({ error: "offline" as const }) },
          },
        },
        reportReady: {
          on: { SNAPSHOT: { target: "route", actions: "takeSnapshot" } },
        },
      },
    },

    hint: {
      initial: "idle",
      states: {
        idle: {
          on: {
            HINT_TEXT: { actions: assign({ hintDraft: ({ event }) => event.text, hintError: null }) },
            PUSH_HINT: { guard: and(["running", "hintReady"]), target: "sending" },
          },
        },
        sending: {
          invoke: {
            src: "pushHint",
            input: ({ context }) => ({ sessionId: context.sessionId, text: context.hintDraft }),
            onDone: [
              {
                guard: ({ event }) => event.output.ok,
                target: "sent",
                actions: assign(({ event }) => ({ hintDraft: "", hintError: null, hintSentTo: event.output.ok ? event.output.data : 0 })),
              },
              { target: "idle", actions: assign({ hintError: ({ event }) => (event.output.ok ? null : event.output.code) }) },
            ],
            onError: { target: "idle", actions: assign({ hintError: "offline" as const }) },
          },
        },
        sent: {
          after: { 4000: "idle" },
          on: {
            HINT_DONE: "idle",
            HINT_TEXT: { target: "idle", actions: assign({ hintDraft: ({ event }) => event.text, hintError: null }) },
          },
        },
      },
    },
  },
});
