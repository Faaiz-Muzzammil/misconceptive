import { describe, expect, it } from "vitest";
import { createActor, fromPromise, waitFor } from "xstate";
import { getSeedCase } from "@/data/cases";
import type { SessionStatus } from "@/lib/domain";
import type { ActionResult, DraftCase, LiveSnapshot } from "@/lib/teacher/types";
import { authoringMachine, setAt } from "./authoring";
import { type ControlAction, teacherSessionMachine } from "./teacher-session";

const snap = (status: SessionStatus): LiveSnapshot => ({
  session: {
    id: "s1",
    status,
    settings: { timer_minutes: 25, max_questions: 12, max_accusations: 2, hints_on: true, pre_post_check_on: true },
    startedAt: null,
    pausedAt: null,
    timerEndsAt: null,
    hasReport: status === "report_ready",
  },
  klass: { id: "k1", name: "7 Blue", grade: 7, joinCode: "ABCDEF" },
  caseInfo: { id: "c1", number: 1, title: "The Dying Garden", concept: "Photosynthesis", gatedClues: 1 },
  teams: [],
  teacherHints: [],
  now: new Date().toISOString(),
});

const NEXT: Record<ControlAction, SessionStatus> = { start: "live", pause: "paused", resume: "live", end: "ended" };

function session(status: SessionStatus, opts: { fail?: boolean; hint?: ActionResult<number> } = {}) {
  const calls: string[] = [];
  const machine = teacherSessionMachine.provide({
    actors: {
      control: fromPromise<ActionResult<{ status: SessionStatus }>, { sessionId: string; action: ControlAction }>(async ({ input }) => {
        calls.push(input.action);
        return opts.fail ? { ok: false, code: "invalid" } : { ok: true, data: { status: NEXT[input.action] } };
      }),
      writeReport: fromPromise<ActionResult<{ status: SessionStatus }>, { sessionId: string }>(async () => ({ ok: true, data: { status: "report_ready" } })),
      pushHint: fromPromise<ActionResult<number>, { sessionId: string; text: string }>(async ({ input }) => {
        calls.push(`hint:${input.text}`);
        return opts.hint ?? { ok: true, data: 3 };
      }),
    },
  });
  return { actor: createActor(machine, { input: { snapshot: snap(status) } }).start(), calls };
}

const control = (a: { getSnapshot(): { value: unknown } }) => (a.getSnapshot().value as { control: string }).control;

describe("teacher session machine", () => {
  it("routes by the server status", () => {
    for (const [s, state] of [
      ["lobby", "lobby"],
      ["live", "live"],
      ["paused", "paused"],
      ["ended", "ended"],
      ["report_ready", "reportReady"],
    ] as const) {
      expect(control(session(s).actor)).toBe(state);
    }
  });

  it("start, pause, resume, then end after a confirm", async () => {
    const { actor, calls } = session("lobby");
    actor.send({ type: "START" });
    await waitFor(actor, () => control(actor) === "live");
    actor.send({ type: "PAUSE" });
    await waitFor(actor, () => control(actor) === "paused");
    actor.send({ type: "RESUME" });
    await waitFor(actor, () => control(actor) === "live");
    actor.send({ type: "END" });
    expect(control(actor)).toBe("confirmingEnd");
    actor.send({ type: "CANCEL" });
    expect(control(actor)).toBe("live");
    actor.send({ type: "END" });
    actor.send({ type: "CONFIRM" });
    await waitFor(actor, () => control(actor) === "ended");
    expect(calls).toEqual(["start", "pause", "resume", "end"]);
    actor.send({ type: "WRITE_REPORT" });
    await waitFor(actor, () => control(actor) === "reportReady");
  });

  it("ignores moves that do not fit the state", () => {
    const { actor, calls } = session("live");
    actor.send({ type: "RESUME" });
    actor.send({ type: "START" });
    expect(control(actor)).toBe("live");
    expect(calls).toEqual([]);
  });

  it("a refused move keeps the state and shows the error", async () => {
    const { actor } = session("live", { fail: true });
    actor.send({ type: "PAUSE" });
    await waitFor(actor, () => actor.getSnapshot().context.error !== null);
    expect(control(actor)).toBe("live");
    expect(actor.getSnapshot().context.error).toBe("invalid");
  });

  it("follows polled snapshots, for example a pause from another tab", () => {
    const { actor } = session("live");
    actor.send({ type: "SNAPSHOT", snapshot: snap("paused") });
    expect(control(actor)).toBe("paused");
  });

  it("pushes a hint without blocking the controls", async () => {
    const { actor, calls } = session("live");
    actor.send({ type: "PUSH_HINT" });
    expect(actor.getSnapshot().value).toMatchObject({ hint: "idle" });
    actor.send({ type: "HINT_TEXT", text: "Look at the leaves." });
    actor.send({ type: "PUSH_HINT" });
    actor.send({ type: "PAUSE" });
    await waitFor(actor, () => (actor.getSnapshot().value as { hint: string }).hint === "sent");
    expect(actor.getSnapshot().context).toMatchObject({ hintDraft: "", hintSentTo: 3 });
    expect(calls).toContain("hint:Look at the leaves.");
    await waitFor(actor, () => control(actor) === "paused");
  });

  it("marks the view stale when a poll fails, fresh on the next snapshot", () => {
    const { actor } = session("live");
    actor.send({ type: "POLL_FAILED" });
    expect(actor.getSnapshot().context.stale).toBe(true);
    actor.send({ type: "SNAPSHOT", snapshot: snap("live") });
    expect(actor.getSnapshot().context.stale).toBe(false);
  });

  it("no hints once the session has ended", () => {
    const { actor, calls } = session("ended");
    actor.send({ type: "HINT_TEXT", text: "Too late" });
    actor.send({ type: "PUSH_HINT" });
    expect(calls).toEqual([]);
  });
});

/* Authoring --------------------------------------------------------------------- */

const garden = getSeedCase("the-dying-garden")!.row.content;
const draft = (over: Partial<DraftCase> = {}): DraftCase => ({
  id: "d1",
  number: 9,
  status: "draft",
  content: garden,
  audit: { passed: true, believer: { identified_unique_culprit: false, picked: null, reasoning: "" }, knower: { identified_unique_culprit: true, picked: "B", reasoning: "" }, code_errors: [], code_warnings: [], attempts: 1, audited_at: "" },
  auditFresh: true,
  validation: { ok: true, errors: [], warnings: [] },
  ...over,
});

function authoring(input: { draft?: DraftCase }, impl: Partial<Record<"generate" | "save" | "audit" | "regenerate" | "publish", (i: never) => Promise<unknown>>> = {}) {
  const ok = <T,>(data: T) => ({ ok: true as const, data });
  const machine = authoringMachine.provide({
    actors: {
      generate: fromPromise(async ({ input }) => (impl.generate ? impl.generate(input as never) : ok({ ok: true, caseId: "d1", audit: draft().audit! }))) as never,
      save: fromPromise(async ({ input }) => (impl.save ? impl.save(input as never) : ok(draft({ content: (input as { content: typeof garden }).content, auditFresh: false })))) as never,
      audit: fromPromise(async () => (impl.audit ? impl.audit(undefined as never) : ok(draft()))) as never,
      regenerate: fromPromise(async ({ input }) => (impl.regenerate ? impl.regenerate(input as never) : ok(draft({ auditFresh: false })))) as never,
      publish: fromPromise(async () => (impl.publish ? impl.publish(undefined as never) : ok(draft({ status: "published" })))) as never,
    },
  });
  return createActor(machine, { input }).start();
}

describe("authoring machine", () => {
  it("topic, misconception, generate, then hands over the new draft id", async () => {
    const a = authoring({});
    expect(a.getSnapshot().value).toBe("choose_topic");
    a.send({ type: "TOPIC", topicId: "photosynthesis", grade: 7 });
    a.send({ type: "GENERATE" });
    expect(a.getSnapshot().value).toBe("choose_misconception");
    a.send({ type: "MISCONCEPTION", misconceptionId: "photo_food_from_soil" });
    a.send({ type: "SETTING", setting: "home" });
    a.send({ type: "GENERATE" });
    expect(a.getSnapshot().value).toBe("generating");
    await waitFor(a, (s) => s.status === "done");
    expect(a.getSnapshot().context.createdId).toBe("d1");
  });

  it("shows what failed when no case passed the checks", async () => {
    const audit = { ...draft().audit!, passed: false, code_errors: ["c2 is too long"] };
    const a = authoring({}, { generate: async () => ({ ok: true, data: { ok: false, caseId: null, audit } }) });
    a.send({ type: "TOPIC", topicId: "photosynthesis", grade: 7 });
    a.send({ type: "MISCONCEPTION", misconceptionId: "photo_food_from_soil" });
    a.send({ type: "GENERATE" });
    await waitFor(a, (s) => s.value === "generate_failed");
    expect(a.getSnapshot().context.failedAudit?.code_errors).toEqual(["c2 is too long"]);
  });

  it("a draft routes to preview only when valid, passed and fresh", () => {
    expect(authoring({ draft: draft() }).getSnapshot().value).toBe("preview");
    expect(authoring({ draft: draft({ auditFresh: false }) }).getSnapshot().value).toBe("needs_fix");
    expect(authoring({ draft: draft({ validation: { ok: false, errors: ["x"], warnings: [] } }) }).getSnapshot().value).toBe("needs_fix");
    expect(authoring({ draft: draft({ status: "published" }) }).getSnapshot().value).toBe("published");
  });

  it("edit, save, then audit again before publishing", async () => {
    const a = authoring({ draft: draft() });
    a.send({ type: "EDIT" });
    a.send({ type: "CHANGE", path: ["suspects", 0, "name"], value: "Zara" });
    expect(a.getSnapshot().context.working?.suspects[0].name).toBe("Zara");
    expect(a.getSnapshot().context.draft?.content.suspects[0].name).toBe(garden.suspects[0].name);
    a.send({ type: "SAVE" });
    await waitFor(a, (s) => s.value === "needs_fix");
    expect(a.getSnapshot().context.draft?.content.suspects[0].name).toBe("Zara");
    a.send({ type: "PUBLISH" });
    expect(a.getSnapshot().value).toBe("needs_fix");
    a.send({ type: "AUDIT" });
    await waitFor(a, (s) => s.value === "preview");
    a.send({ type: "PUBLISH" });
    await waitFor(a, (s) => s.value === "published");
  });

  it("a save that breaks a rule keeps the teacher's work and lists the errors", async () => {
    const a = authoring({ draft: draft() }, { save: async () => ({ ok: true, data: draft({ validation: { ok: false, errors: ["c1: too long"], warnings: [] } }) }) });
    a.send({ type: "EDIT" });
    a.send({ type: "CHANGE", path: ["clues", 0, "text"], value: "x ".repeat(30) });
    a.send({ type: "SAVE" });
    await waitFor(a, (s) => s.matches({ editing: "open" }) && s.context.editErrors.length > 0);
    expect(a.getSnapshot().context.working?.clues[0].text).toBe("x ".repeat(30));
    a.send({ type: "CANCEL" });
    expect(a.getSnapshot().value).toBe("preview");
  });

  it("regenerates one part with the teacher's note", async () => {
    let got: unknown;
    const a = authoring({ draft: draft() }, {
      regenerate: async (i) => {
        got = i;
        return { ok: true, data: draft({ auditFresh: false }) };
      },
    });
    a.send({ type: "NOTE", note: "Make her a shopkeeper." });
    a.send({ type: "REGENERATE", part: { kind: "suspect", id: "A" } });
    expect(a.getSnapshot().context.regenerating).toEqual({ kind: "suspect", id: "A" });
    await waitFor(a, (s) => s.value === "needs_fix");
    expect(got).toMatchObject({ caseId: "d1", part: { kind: "suspect", id: "A" }, note: "Make her a shopkeeper." });
    expect(a.getSnapshot().context).toMatchObject({ regenerating: null, note: "" });
  });

  it("library cases cannot be edited", () => {
    const a = authoring({ draft: draft({ status: "published" }) });
    a.send({ type: "EDIT" });
    expect(a.getSnapshot().value).toBe("published");
  });

  it("setAt copies along the path and leaves the original alone", () => {
    const src = { a: [{ b: 1 }, { b: 2 }] };
    const out = setAt(src, ["a", 1, "b"], 3);
    expect(out).toEqual({ a: [{ b: 1 }, { b: 3 }] });
    expect(src.a[1].b).toBe(2);
    expect(out.a[0]).toBe(src.a[0]);
  });
});

describe("opening the builder from the insights page", () => {
  it("starts on the chosen idea, and can still go back to the topics", () => {
    const actor = createActor(authoringMachine, { input: { topicId: "photosynthesis", misconceptionId: "photo_food_from_soil", grade: 7 } }).start();
    expect(actor.getSnapshot().value).toBe("choose_misconception");
    expect(actor.getSnapshot().context.misconceptionId).toBe("photo_food_from_soil");
    actor.send({ type: "BACK" });
    expect(actor.getSnapshot().value).toBe("choose_topic");
  });
});
