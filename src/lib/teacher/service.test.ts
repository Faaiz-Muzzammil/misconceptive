import { beforeEach, describe, expect, it } from "vitest";
import { getSeedCase } from "@/data/cases";
import { fixtureSessions } from "@/data/fixtures/classes";
import { mockProvider } from "@/lib/ai/mock";
import { memoryRepository, resetMemoryStore } from "@/lib/db/memory";
import { LOCAL_TEACHER_ID } from "./local";
import type { Member } from "@/lib/domain";
import { accuse, askSuspect, attemptGate, GameError, getTeamView, joinTeam, submitCheck } from "@/lib/game/engine";
import {
  auditDraft,
  cleanSettings,
  contentHash,
  controlSession,
  createClass,
  generateDraft,
  getCaseForTeacher,
  getDashboard,
  getLiveSnapshot,
  getReport,
  getReportCsv,
  overrideGrade,
  publishCase,
  pushHint,
  regeneratePart,
  saveDraft,
  startSession,
  STUCK_IDLE_MS,
  TeacherError,
  type TeacherDeps,
  writeSessionReport,
} from "./service";

let clock = new Date("2026-12-06T09:00:00Z");
const deps: TeacherDeps = { repo: memoryRepository, ai: mockProvider, now: () => clock };
const play = { repo: memoryRepository, ai: mockProvider, now: () => clock };
const ME = LOCAL_TEACHER_ID;
const OTHER = "00000000-0000-4000-a000-0000000000ff";

const garden = getSeedCase("the-dying-garden")!;
const members: Member[] = [
  { nickname: "Ayesha", role: "detective" },
  { nickname: "Bilal", role: "analyst" },
  { nickname: "Sana", role: "recorder" },
];
const goodCheck = ["q1", "q2", "q3"].map((q) => ({ question_id: q, answer_id: "b", reason_id: "r2" }));
const strong = {
  suspectId: "B" as const,
  citedClueIds: ["c4"],
  conceptNamed: "Photosynthesis",
  explanation: "Only the covered plants turned yellow because the sheet blocked sunlight, and plants make their food using light.",
  pasted: false,
  votes: members.map((m) => ({ nickname: m.nickname, suspectId: "B" as const, reason: "" })),
};

async function code(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return "ok";
  } catch (e) {
    return e instanceof TeacherError || e instanceof GameError ? e.code : String(e);
  }
}

const tick = (ms: number) => {
  clock = new Date(clock.getTime() + ms);
};

/** A fresh class running the garden case, in the lobby. */
async function lobby() {
  const klass = await createClass(ME, { name: "7 Blue", grade: 7 }, deps);
  const session = await startSession(ME, { classId: klass.id, caseId: garden.row.id, settings: { timer_minutes: 20 } }, deps);
  return { klass, session };
}

async function team(joinCode: string, name = "Sherlocks") {
  const { teamId } = await joinTeam({ code: joinCode, teamName: name, members }, play);
  await submitCheck(teamId, "pre", goodCheck, play);
  return teamId;
}

beforeEach(() => {
  resetMemoryStore();
  // The memory store stamps rows with the wall clock, so the test clock starts there too.
  clock = new Date();
});

describe("ownership", () => {
  it("another teacher sees none of my classes, sessions or drafts", async () => {
    const mine = await getDashboard(ME, deps);
    expect(mine.classes.length).toBeGreaterThan(0);
    const theirs = await getDashboard(OTHER, deps);
    expect(theirs.classes).toHaveLength(0);
    expect(theirs.sessions).toHaveLength(0);

    const s = fixtureSessions[0].id;
    expect(await code(getLiveSnapshot(OTHER, s, deps))).toBe("not_found");
    expect(await code(controlSession(OTHER, s, "pause", deps))).toBe("not_found");
    expect(await code(pushHint(OTHER, s, "Look again", deps))).toBe("not_found");
    expect(await code(getReport(OTHER, s, deps))).toBe("not_found");
  });

  it("library cases are open to all; drafts only to their author", async () => {
    expect((await getCaseForTeacher(OTHER, garden.row.id, deps)).mine).toBe(false);
    const g = await generateDraft(ME, { misconceptionId: "photo_food_from_soil", grade: 7, setting: "home" }, deps);
    expect(await code(getCaseForTeacher(OTHER, g.caseId!, deps))).toBe("not_found");
    expect(await code(saveDraft(OTHER, g.caseId!, garden.row.content, deps))).toBe("not_found");
  });
});

describe("classes and sessions", () => {
  it("creates a class with a join code and lists it", async () => {
    const k = await createClass(ME, { name: "  7   Blue ", grade: 7 }, deps);
    expect(k.name).toBe("7 Blue");
    expect(k.join_code).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect((await getDashboard(ME, deps)).classes.map((c) => c.id)).toContain(k.id);
    expect(await code(createClass(ME, { name: " ", grade: 7 }, deps))).toBe("invalid");
    expect(await code(createClass(ME, { name: "X", grade: 9 as 7 }, deps))).toBe("invalid");
  });

  it("opens a lobby, one session per class at a time", async () => {
    const { klass, session } = await lobby();
    expect(session.status).toBe("lobby");
    expect(session.settings.timer_minutes).toBe(20);
    expect(await code(startSession(ME, { classId: klass.id, caseId: garden.row.id, settings: {} }, deps))).toBe("class_busy");
    const dash = await getDashboard(ME, deps);
    expect(dash.classes.find((c) => c.id === klass.id)?.activeSessionId).toBe(session.id);
  });

  it("only published cases can run", async () => {
    const k = await createClass(ME, { name: "7 Red", grade: 7 }, deps);
    const g = await generateDraft(ME, { misconceptionId: "photo_food_from_soil", grade: 7, setting: "home" }, deps);
    expect(await code(startSession(ME, { classId: k.id, caseId: g.caseId!, settings: {} }, deps))).toBe("not_published");
  });

  it("clamps settings to safe ranges", () => {
    expect(cleanSettings({ timer_minutes: 500, max_questions: 1, max_accusations: 9 })).toMatchObject({ timer_minutes: 90, max_questions: 3, max_accusations: 3 });
    expect(cleanSettings({ timer_minutes: Number.NaN })).toMatchObject({ timer_minutes: 25, hints_on: true });
  });
});

describe("running a session", () => {
  it("students wait in the lobby, play when live, freeze when paused, stop when ended", async () => {
    const { klass, session } = await lobby();
    const t = await team(klass.join_code);
    const v0 = await getTeamView(t, play);
    expect(v0.session.status).toBe("lobby");
    expect(v0.session.timerEndsAt).toBeNull();
    expect(await code(askSuspect(t, "A", "What did you do?", play))).toBe("not_started");

    clock = new Date(Date.now() + 1000); // start a moment after the team joined
    await controlSession(ME, session.id, "start", deps);
    const v1 = await getTeamView(t, play);
    expect(v1.session.status).toBe("live");
    const endsAt = new Date(v1.session.timerEndsAt!).getTime();
    expect(endsAt - clock.getTime()).toBe(20 * 60_000);
    expect(await code(askSuspect(t, "A", "What did you do?", play))).toBe("ok");

    tick(60_000);
    await controlSession(ME, session.id, "pause", deps);
    expect((await getTeamView(t, play)).session.pausedAt).toBe(clock.toISOString());
    expect(await code(askSuspect(t, "A", "And then?", play))).toBe("paused");

    tick(120_000);
    const resumed = await controlSession(ME, session.id, "resume", deps);
    expect(resumed.paused_ms).toBe(120_000);
    const v2 = await getTeamView(t, play);
    expect(new Date(v2.session.timerEndsAt!).getTime()).toBe(endsAt + 120_000);

    await controlSession(ME, session.id, "end", deps);
    expect(await code(askSuspect(t, "A", "Hello?", play))).toBe("session_closed");
    expect(await code(controlSession(ME, session.id, "resume", deps))).toBe("invalid");
  });

  it("ending while paused counts the pause", async () => {
    const { session } = await lobby();
    await controlSession(ME, session.id, "start", deps);
    await controlSession(ME, session.id, "pause", deps);
    tick(30_000);
    const ended = await controlSession(ME, session.id, "end", deps);
    expect(ended).toMatchObject({ status: "ended", paused_at: null, paused_ms: 30_000 });
  });

  it("pushes a hint to every team, free", async () => {
    const { klass, session } = await lobby();
    const a = await team(klass.join_code, "Owls");
    const b = await team(klass.join_code, "Foxes");
    await controlSession(ME, session.id, "start", deps);
    expect(await pushHint(ME, session.id, "  Look at  which plants changed. ", deps)).toBe(2);
    for (const t of [a, b]) {
      const v = await getTeamView(t, play);
      expect(v.teacherHints).toEqual(["Look at which plants changed."]);
      expect(v.hintsLeft).toBe(3);
    }
    expect((await getLiveSnapshot(ME, session.id, deps)).teacherHints).toEqual(["Look at which plants changed."]);
    expect(await code(pushHint(ME, session.id, "x".repeat(201), deps))).toBe("invalid");
  });
});

describe("live snapshot", () => {
  it("shows phase, counts and why a team may need help", async () => {
    const { klass, session } = await lobby();
    const idle = await team(klass.join_code, "Owls");
    const gate = await team(klass.join_code, "Foxes");
    const solver = await team(klass.join_code, "Hawks");
    await controlSession(ME, session.id, "start", deps);

    await askSuspect(idle, "A", "What did you do?", play);
    for (const a of ["soil", "water", "air"]) await attemptGate(gate, "c4", a, play);
    await attemptGate(solver, "c4", "Plants use sunlight to make their food", play);
    await accuse(solver, strong, play);

    tick(STUCK_IDLE_MS + 1000);
    await askSuspect(gate, "B", "Why the sheet?", play);
    await askSuspect(solver, "A", "Thanks", play).catch(() => undefined);

    const snap = await getLiveSnapshot(ME, session.id, deps);
    const by = (n: string) => snap.teams.find((t) => t.name === n)!;
    expect(snap.klass.joinCode).toBe(klass.join_code);
    expect(by("Owls")).toMatchObject({ phase: "investigating", questionsUsed: 1, stuck: "idle" });
    expect(by("Foxes")).toMatchObject({ phase: "investigating", stuck: "gate", cluesOpened: 0 });
    expect(by("Hawks")).toMatchObject({ phase: "last_check", caught: true, cluesOpened: 1, stuck: null });
    expect(JSON.stringify(snap)).not.toMatch(/is_culprit|accepted_idea|key_clue_id/);
  });

  it("a team that joined but has not done the warm up shows as warming up", async () => {
    const { klass, session } = await lobby();
    await joinTeam({ code: klass.join_code, teamName: "Late", members }, play);
    const snap = await getLiveSnapshot(ME, session.id, deps);
    expect(snap.teams[0]).toMatchObject({ phase: "warm_up", stuck: null });
  });
});

describe("report", () => {
  async function played() {
    const { klass, session } = await lobby();
    const solver = await team(klass.join_code, "Hawks");
    const guesser = await team(klass.join_code, "Owls");
    await team(klass.join_code, "Sloths");
    await controlSession(ME, session.id, "start", deps);
    await attemptGate(solver, "c4", "Plants use sunlight to make their food", play);
    await accuse(solver, strong, play);
    await submitCheck(solver, "post", goodCheck, play);
    await accuse(guesser, { ...strong, citedClueIds: ["c3"], conceptNamed: "Dunno", explanation: "It was him." }, play);
    await controlSession(ME, session.id, "end", deps);
    return { session, solver, guesser };
  }

  it("counts caught, solved and the score spread", async () => {
    const { session } = await played();
    const { data } = await getReport(ME, session.id, deps);
    expect(data.counts).toEqual({ teams: 3, caught: 1, solved: 2, accused: 2 });
    expect(data.distribution[6]).toBe(1);
    expect(data.distribution.reduce((a, b) => a + b, 0)).toBe(2);
    const sloths = data.teams.find((t) => t.name === "Sloths")!;
    expect(sloths.caseCell).toBe("not_reached");
    expect(data.teams.find((t) => t.name === "Owls")!.caseCell).toBe("missed");
    expect(data.standouts.map((s) => s.team)).toEqual(["Hawks"]);
    expect(data.checks).toMatchObject({ questions: 3, paired: 1 });
  });

  it("exports a CSV with one row per team", async () => {
    const { session } = await played();
    const { csv, filename } = await getReportCsv(ME, session.id, deps);
    const rows = csv.trim().split("\r\n");
    expect(rows).toHaveLength(4);
    expect(rows[0]).toMatch(/^team,members,misconception_caught/);
    expect(filename).toMatch(/^the-dying-garden-[A-Z2-9]{6}-\d{4}-\d{2}-\d{2}\.csv$/);
  });

  it("writes the summary only after the session ends", async () => {
    const { session } = await lobby();
    expect(await code(writeSessionReport(ME, session.id, deps))).toBe("invalid");
  });

  it("marks the session report ready with a summary and reteach", async () => {
    const { session } = await played();
    const done = await writeSessionReport(ME, session.id, deps);
    expect(done.status).toBe("report_ready");
    expect(done.report?.reteach).toHaveLength(3);
    expect(done.report?.teams_needing_help).toContain("Owls");
  });

  it("a teacher override replaces the AI grade, and can be undone", async () => {
    const { session } = await played();
    const before = await getReport(ME, session.id, deps);
    const owls = before.data.teams.find((t) => t.name === "Owls")!;
    const accId = owls.best!.id;
    await overrideGrade(ME, session.id, accId, { scores: { clue: 1, concept: 2, conclusion: 1 }, misconception_caught: true, note: "Said it out loud in class." }, deps);
    const after = (await getReport(ME, session.id, deps)).data.teams.find((t) => t.name === "Owls")!;
    expect(after.best).toMatchObject({ total: 4, caught: true, overridden: true, overrideNote: "Said it out loud in class." });
    expect(after.best!.aiScores).toEqual(owls.best!.aiScores);

    await overrideGrade(ME, session.id, accId, null, deps);
    expect((await getReport(ME, session.id, deps)).data.teams.find((t) => t.name === "Owls")!.best!.overridden).toBe(false);

    expect(await code(overrideGrade(ME, session.id, accId, { scores: { clue: 3 as 2, concept: 0, conclusion: 0 }, misconception_caught: false, note: "" }, deps))).toBe("invalid");
    expect(await code(overrideGrade(ME, session.id, "nope", null, deps))).toBe("not_found");
  });
});

describe("case builder", () => {
  const input = { misconceptionId: "photo_food_from_soil", grade: 7 as const, setting: "home" as const };

  it("generates, audits and saves a draft with a fresh audit", async () => {
    const g = await generateDraft(ME, input, deps);
    expect(g.ok).toBe(true);
    const { draft } = await getCaseForTeacher(ME, g.caseId!, deps);
    expect(draft).toMatchObject({ status: "draft", auditFresh: true, validation: { ok: true } });
    expect(draft.audit?.passed).toBe(true);
  });

  it("an edit makes the audit stale; publishing needs a fresh pass", async () => {
    const g = await generateDraft(ME, input, deps);
    const { draft } = await getCaseForTeacher(ME, g.caseId!, deps);
    const edited = structuredClone(draft.content);
    edited.hook = "The mint on the roof went pale in one week.";
    const saved = await saveDraft(ME, g.caseId!, edited, deps);
    expect(saved).toMatchObject({ auditFresh: false, validation: { ok: true } });
    expect(await code(publishCase(ME, g.caseId!, deps))).toBe("audit_needed");

    const audited = await auditDraft(ME, g.caseId!, deps);
    expect(audited.auditFresh).toBe(true);
    const published = await publishCase(ME, g.caseId!, deps);
    expect(published.status).toBe("published");
    expect(await code(saveDraft(ME, g.caseId!, edited, deps))).toBe("invalid");
  });

  it("an invalid edit is not saved and comes back with its errors", async () => {
    const g = await generateDraft(ME, input, deps);
    const { draft } = await getCaseForTeacher(ME, g.caseId!, deps);
    const broken = structuredClone(draft.content);
    broken.clues[0].text = "This clue is far too long for a student to read in one go at all.";
    const res = await saveDraft(ME, g.caseId!, broken, deps);
    expect(res.validation.ok).toBe(false);
    expect(res.validation.errors.join(" ")).toMatch(/c1/);
    expect((await getCaseForTeacher(ME, g.caseId!, deps)).draft.content.clues[0].text).toBe(draft.content.clues[0].text);
  });

  it("rewrites one suspect and keeps the rest; the scripted AI cannot rewrite clues", async () => {
    const g = await generateDraft(ME, input, deps);
    const { draft } = await getCaseForTeacher(ME, g.caseId!, deps);
    const next = await regeneratePart(ME, g.caseId!, { kind: "suspect", id: "A" }, "", deps);
    const a0 = draft.content.suspects[0];
    const a1 = next.content.suspects[0];
    expect(a1.personality).not.toBe(a0.personality);
    expect(a1).toMatchObject({ id: "A", name: a0.name, is_culprit: a0.is_culprit });
    expect(next.content.suspects.slice(1)).toEqual(draft.content.suspects.slice(1));
    expect(next.auditFresh).toBe(false);
    expect(await code(regeneratePart(ME, g.caseId!, { kind: "clue", id: "c1" }, "", deps))).toBe("ai_limit");
  });

  it("the scripted AI only generates the seeded misconceptions", async () => {
    expect(await code(generateDraft(ME, { ...input, misconceptionId: "nope" }, deps))).toBe("invalid");
  });

  it("hashes content the same whatever the key order", () => {
    const c = garden.row.content;
    const shuffled = Object.fromEntries(Object.entries(c).reverse()) as typeof c;
    expect(contentHash(shuffled)).toBe(contentHash(c));
    expect(contentHash({ ...c, hook: c.hook + " " })).not.toBe(contentHash(c));
  });
});
