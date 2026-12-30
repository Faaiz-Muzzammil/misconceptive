import { assign, fromPromise, setup } from "xstate";
import type { CasePart } from "@/lib/ai/provider";
import type { Case, SettingHint } from "@/lib/case/schema";
import type { AuditReport, Grade } from "@/lib/domain";
import type { ActionResult, DraftCase, TeacherErrorCode } from "@/lib/teacher/types";

/**
 * The case builder (brief section 8, authoring machine).
 *
 *   choose_topic ─▶ choose_misconception ─▶ generating ─┬▶ generated (open the draft)
 *                                                       └▶ generate_failed
 *   draft page:  route ─┬▶ preview ─▶ publishing ─▶ published
 *                       └▶ needs_fix
 *                preview | needs_fix ─▶ editing ─▶ saving ─▶ route
 *                preview | needs_fix ─▶ auditing ─▶ route
 *                preview | needs_fix ─▶ regenerating ─▶ route
 *
 * needs_fix means: the code checks found errors, the audit failed, or the
 * content changed since the last audit. Publishing needs a fresh pass.
 */

export type Path = (string | number)[];

export interface AuthoringContext {
  topicId: string | null;
  misconceptionId: string | null;
  grade: Grade;
  setting: SettingHint;
  draft: DraftCase | null;
  /** Working copy while editing; saved only on SAVE. */
  working: Case | null;
  /** Errors from the last save attempt that was not stored. */
  editErrors: string[];
  failedAudit: AuditReport | null;
  createdId: string | null;
  regenerating: CasePart | null;
  note: string;
  error: TeacherErrorCode | null;
}

export type AuthoringEvent =
  | { type: "TOPIC"; topicId: string; grade: Grade }
  | { type: "MISCONCEPTION"; misconceptionId: string }
  | { type: "SETTING"; setting: SettingHint }
  | { type: "BACK" }
  | { type: "FORWARD" }
  | { type: "GENERATE" }
  | { type: "EDIT" }
  | { type: "CHANGE"; path: Path; value: unknown }
  | { type: "SAVE" }
  | { type: "CANCEL" }
  | { type: "AUDIT" }
  | { type: "NOTE"; note: string }
  | { type: "REGENERATE"; part: CasePart }
  | { type: "PUBLISH" };

export type GenerateOutput = { ok: boolean; caseId: string | null; audit: AuditReport };

/** Immutable set at a path, for the editor's fields. */
export function setAt<T>(obj: T, path: Path, value: unknown): T {
  if (path.length === 0) return value as T;
  const [head, ...rest] = path;
  if (Array.isArray(obj)) {
    const copy = [...obj];
    copy[head as number] = setAt(copy[head as number], rest, value);
    return copy as T;
  }
  const o = (obj ?? {}) as Record<string, unknown>;
  return { ...o, [head]: setAt(o[head as string], rest, value) } as T;
}

const blank = (input: { draft?: DraftCase | null; topicId?: string | null; misconceptionId?: string | null; grade?: Grade }): AuthoringContext => ({
  topicId: input.topicId ?? null,
  misconceptionId: input.misconceptionId ?? null,
  grade: input.grade ?? 7,
  setting: "school",
  draft: input.draft ?? null,
  working: null,
  editErrors: [],
  failedAudit: null,
  createdId: null,
  regenerating: null,
  note: "",
  error: null,
});

export const authoringMachine = setup({
  types: {
    context: {} as AuthoringContext,
    events: {} as AuthoringEvent,
    input: {} as { draft?: DraftCase | null; topicId?: string | null; misconceptionId?: string | null; grade?: Grade },
  },
  actors: {
    generate: fromPromise<ActionResult<GenerateOutput>, { misconceptionId: string; grade: Grade; setting: SettingHint }>(async () => {
      throw new Error("Provide the generate actor.");
    }),
    save: fromPromise<ActionResult<DraftCase>, { caseId: string; content: Case }>(async () => {
      throw new Error("Provide the save actor.");
    }),
    audit: fromPromise<ActionResult<DraftCase>, { caseId: string }>(async () => {
      throw new Error("Provide the audit actor.");
    }),
    regenerate: fromPromise<ActionResult<DraftCase>, { caseId: string; part: CasePart; note: string }>(async () => {
      throw new Error("Provide the regenerate actor.");
    }),
    publish: fromPromise<ActionResult<DraftCase>, { caseId: string }>(async () => {
      throw new Error("Provide the publish actor.");
    }),
  },
  guards: {
    /** Opened from the insights page with the idea already chosen. */
    hasIdea: ({ context }) => context.topicId !== null && context.misconceptionId !== null,
    hasTopic: ({ context }) => context.topicId !== null,
    hasDraft: ({ context }) => context.draft !== null,
    isPublished: ({ context }) => context.draft?.status === "published",
    /** Ready to publish: valid, audit passed, and the audit ran on this exact content. */
    isClean: ({ context }) => Boolean(context.draft && context.draft.validation.ok && context.draft.audit?.passed && context.draft.auditFresh),
    canGenerate: ({ context }) => Boolean(context.misconceptionId),
    isDraft: ({ context }) => context.draft?.status === "draft",
  },
}).createMachine({
  id: "authoring",
  context: ({ input }) => blank(input),
  initial: "start",
  states: {
    start: {
      always: [{ guard: "hasDraft", target: "route" }, { guard: "hasIdea", target: "choose_misconception" }, { target: "choose_topic" }],
    },

    choose_topic: {
      on: {
        TOPIC: { target: "choose_misconception", actions: assign(({ event }) => ({ topicId: event.topicId, grade: event.grade, misconceptionId: null })) },
        // After Back, Forward returns to the ideas with the picks kept.
        FORWARD: { guard: "hasTopic", target: "choose_misconception" },
      },
    },
    choose_misconception: {
      on: {
        MISCONCEPTION: { actions: assign({ misconceptionId: ({ event }) => event.misconceptionId }) },
        SETTING: { actions: assign({ setting: ({ event }) => event.setting }) },
        BACK: "choose_topic",
        GENERATE: { guard: "canGenerate", target: "generating", actions: assign({ error: null, failedAudit: null }) },
      },
    },
    generating: {
      invoke: {
        src: "generate",
        input: ({ context }) => ({ misconceptionId: context.misconceptionId!, grade: context.grade, setting: context.setting }),
        onDone: [
          {
            guard: ({ event }) => event.output.ok && event.output.data.caseId !== null,
            target: "generated",
            actions: assign({ createdId: ({ event }) => (event.output.ok ? event.output.data.caseId : null) }),
          },
          {
            guard: ({ event }) => event.output.ok,
            target: "generate_failed",
            actions: assign({ failedAudit: ({ event }) => (event.output.ok ? event.output.data.audit : null) }),
          },
          { target: "choose_misconception", actions: assign({ error: ({ event }) => (event.output.ok ? null : event.output.code) }) },
        ],
        onError: { target: "choose_misconception", actions: assign({ error: "offline" as const }) },
      },
    },
    /** The page opens the saved draft (it may still need fixes). */
    generated: { type: "final" },
    generate_failed: {
      on: { GENERATE: { target: "generating", actions: assign({ error: null, failedAudit: null }) }, BACK: "choose_misconception" },
    },

    route: {
      always: [{ guard: "isPublished", target: "published" }, { guard: "isClean", target: "preview" }, { target: "needs_fix" }],
    },
    preview: {
      on: {
        EDIT: { guard: "isDraft", target: "editing" },
        AUDIT: { guard: "isDraft", target: "auditing" },
        REGENERATE: { guard: "isDraft", target: "regenerating" },
        NOTE: { actions: assign({ note: ({ event }) => event.note }) },
        PUBLISH: { guard: "isDraft", target: "publishing" },
      },
    },
    needs_fix: {
      on: {
        EDIT: { guard: "isDraft", target: "editing" },
        AUDIT: { guard: "isDraft", target: "auditing" },
        REGENERATE: { guard: "isDraft", target: "regenerating" },
        NOTE: { actions: assign({ note: ({ event }) => event.note }) },
      },
    },
    editing: {
      initial: "fresh",
      states: {
        // A fresh working copy on the way in; a failed save comes back to "open" with the teacher's work kept.
        fresh: {
          entry: assign(({ context }) => ({ working: structuredClone(context.draft!.content), editErrors: [], error: null })),
          always: "open",
        },
        open: {},
      },
      on: {
        CHANGE: { actions: assign({ working: ({ context, event }) => setAt(context.working!, event.path, event.value) }) },
        SAVE: "saving",
        CANCEL: { target: "route", actions: assign({ working: null, editErrors: [] }) },
      },
    },
    saving: {
      invoke: {
        src: "save",
        input: ({ context }) => ({ caseId: context.draft!.id, content: context.working! }),
        onDone: [
          {
            guard: ({ event }) => event.output.ok && event.output.data.validation.ok,
            target: "route",
            actions: assign(({ event }) => ({ draft: event.output.ok ? event.output.data : null, working: null, editErrors: [], error: null })),
          },
          {
            guard: ({ event }) => event.output.ok,
            target: "editing.open",
            actions: assign({ editErrors: ({ event }) => (event.output.ok ? event.output.data.validation.errors : []) }),
          },
          { target: "editing.open", actions: assign({ error: ({ event }) => (event.output.ok ? null : event.output.code) }) },
        ],
        onError: { target: "editing.open", actions: assign({ error: "offline" as const }) },
      },
    },
    auditing: {
      invoke: {
        src: "audit",
        input: ({ context }) => ({ caseId: context.draft!.id }),
        onDone: {
          target: "route",
          actions: assign(({ event }) => (event.output.ok ? { draft: event.output.data, error: null } : { error: event.output.code })),
        },
        onError: { target: "route", actions: assign({ error: "offline" as const }) },
      },
    },
    regenerating: {
      entry: assign({ regenerating: ({ event }) => (event.type === "REGENERATE" ? event.part : null), error: null }),
      exit: assign({ regenerating: null }),
      invoke: {
        src: "regenerate",
        input: ({ context }) => ({ caseId: context.draft!.id, part: context.regenerating!, note: context.note }),
        onDone: {
          target: "route",
          actions: assign(({ event }) => {
            if (!event.output.ok) return { error: event.output.code };
            // A rewrite that broke a rule is not stored; say so and keep the case as it was.
            if (!event.output.data.validation.ok) return { error: "invalid" as const };
            return { draft: event.output.data, note: "", error: null };
          }),
        },
        onError: { target: "route", actions: assign({ error: "offline" as const }) },
      },
    },
    publishing: {
      invoke: {
        src: "publish",
        input: ({ context }) => ({ caseId: context.draft!.id }),
        onDone: {
          target: "route",
          actions: assign(({ event }) => (event.output.ok ? { draft: event.output.data, error: null } : { error: event.output.code })),
        },
        onError: { target: "route", actions: assign({ error: "offline" as const }) },
      },
    },
    published: {},
  },
});
