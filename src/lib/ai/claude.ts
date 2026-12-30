import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";
import type { Case } from "@/lib/case/schema";
import { applyScoringCaps, isMisconceptionCaught, type Band } from "@/lib/game/scoring";
import { AiOutputError } from "./errors";
import { capWords, checkAiText, cleanAiText, givesAway, isMetaOrJailbreak } from "./guard";
import { AI_LIMITS, CALL_SETTINGS, MODELS, type ModelRole } from "./models";
import { AuditOutput, buildAuditSystem, buildAuditUser, type Persona, VERSION as AUDIT_VERSION } from "./prompts/auditor";
import { buildGateSystem, buildGateUser, GateOutput, GENERIC_NUDGES, NUDGE_MAX_WORDS, VERSION as GATE_VERSION } from "./prompts/gate";
import { buildGeneratorSystem, buildGeneratorUser, GeneratorOutput, VERSION as GENERATOR_VERSION } from "./prompts/generator";
import { buildGraderSystem, buildGraderUser, GraderOutput, VERSION as GRADER_VERSION } from "./prompts/grader";
import { applyPart, buildPartSystem, buildPartUser, CluePartOutput, SuspectPartOutput, VERSION as PART_VERSION } from "./prompts/part";
import { buildReportSystem, buildReportUser, ReportOutput, VERSION as REPORT_VERSION } from "./prompts/report";
import { buildSuspectSystem, buildSuspectUser, fallbackLine, SuspectOutput, VERSION as SUSPECT_VERSION } from "./prompts/suspect";
import type { AiProvider, GradeResult, ReportSummary } from "./provider";

/**
 * The Claude provider. Every call:
 *   1. builds its prompt from a versioned module in `prompts/`,
 *   2. asks for structured JSON and validates it with Zod,
 *   3. cleans and checks the text before any student sees it,
 *   4. falls back to safe, in character text when the model refuses or
 *      writes something that fails the check.
 * Network errors and timeouts are thrown; the game engine turns them into a
 * friendly "try again" that costs the team nothing.
 */

export const PROMPT_VERSIONS = {
  suspectChat: SUSPECT_VERSION,
  gateCheck: GATE_VERSION,
  reasoningGrader: GRADER_VERSION,
  caseGenerator: GENERATOR_VERSION,
  partRewriter: PART_VERSION,
  caseAuditor: AUDIT_VERSION,
  reportWriter: REPORT_VERSION,
} as const satisfies Record<ModelRole, string>;

/** The slice of the SDK client we use. Tests pass a fake. */
export interface MessagesApi {
  messages: {
    create(body: Anthropic.MessageCreateParamsNonStreaming, options?: { timeout?: number; maxRetries?: number }): PromiseLike<Anthropic.Message>;
  };
}

export interface CallLog {
  role: ModelRole;
  model: string;
  promptVersion: string;
  ms: number;
  ok: boolean;
  error?: string;
  usage?: { input: number; output: number; cacheRead: number; cacheWrite: number };
}

export interface ClaudeOptions {
  /** Called after every request. Never receives student text. */
  onCall?: (log: CallLog) => void;
}

const defaultOnCall = (log: CallLog) => {
  if (!log.ok) console.warn(`[ai] ${log.role} failed after ${log.ms}ms: ${log.error}`);
  else if (process.env.AI_LOG === "1") console.info(`[ai] ${log.role} ${log.model} ${log.ms}ms`, log.usage);
};

const schemaCache = new WeakMap<z.ZodType, Anthropic.JSONOutputFormat>();
function formatFor(schema: z.ZodType): Anthropic.JSONOutputFormat {
  let f = schemaCache.get(schema);
  if (!f) {
    f = { type: "json_schema", schema: zodOutputFormat(schema).schema };
    schemaCache.set(schema, f);
  }
  return f;
}

export function createClaudeProvider(api: MessagesApi, opts: ClaudeOptions = {}): AiProvider {
  const onCall = opts.onCall ?? defaultOnCall;

  async function callJson<S extends z.ZodType>(role: ModelRole, system: string, user: string, schema: S): Promise<z.infer<S>> {
    const s = CALL_SETTINGS[role];
    const started = Date.now();
    const log: CallLog = { role, model: MODELS[role], promptVersion: PROMPT_VERSIONS[role], ms: 0, ok: false };
    try {
      const res = await api.messages.create(
        {
          model: MODELS[role],
          max_tokens: s.maxTokens,
          // The system prompt is stable per case and role, so it is the cache prefix.
          system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
          messages: [{ role: "user", content: user }],
          output_config: { effort: s.effort, format: formatFor(schema) },
          ...(s.thinking ? {} : { thinking: { type: "disabled" as const } }),
        },
        { timeout: s.timeoutMs, maxRetries: 1 },
      );
      log.usage = {
        input: res.usage.input_tokens,
        output: res.usage.output_tokens,
        cacheRead: res.usage.cache_read_input_tokens ?? 0,
        cacheWrite: res.usage.cache_creation_input_tokens ?? 0,
      };
      if (res.stop_reason === "refusal") throw new AiOutputError("refusal");
      if (res.stop_reason === "max_tokens") throw new AiOutputError("truncated");
      const text = res.content.find((b): b is Anthropic.TextBlock => b.type === "text")?.text;
      if (!text) throw new AiOutputError("no_text");
      let json: unknown;
      try {
        json = JSON.parse(text);
      } catch {
        throw new AiOutputError("bad_json");
      }
      const parsed = schema.safeParse(json);
      if (!parsed.success) {
        throw new AiOutputError(
          "bad_shape",
          parsed.error.issues.map((i) => `${i.path.join(".") || "output"}: ${i.message}`),
        );
      }
      log.ok = true;
      return parsed.data;
    } catch (e) {
      log.error = e instanceof Error ? e.message : String(e);
      throw e;
    } finally {
      log.ms = Date.now() - started;
      onCall(log);
    }
  }

  return {
    name: "claude",

    async suspectReply({ caseContent: c, suspectId, question, history, unlockedClueIds }) {
      const suspect = c.suspects.find((s) => s.id === suspectId);
      if (!suspect) throw new Error(`Unknown suspect ${suspectId}`);
      const seed = history.length + question.length;
      const fallback = { text: fallbackLine(seed), cracked: false, deflected: true };

      // Obvious attempts to break the game never reach the model.
      if (isMetaOrJailbreak(question)) return fallback;

      const keyClueOpen = unlockedClueIds.includes(c.key_clue_id);
      let out: SuspectOutput;
      try {
        out = await callJson(
          "suspectChat",
          buildSuspectSystem(c, suspectId, keyClueOpen),
          buildSuspectUser({ caseContent: c, suspectId, question, history, keyClueOpen }),
          SuspectOutput,
        );
      } catch (e) {
        if (e instanceof AiOutputError) return fallback;
        throw e;
      }

      const text = capWords(cleanAiText(out.reply), AI_LIMITS.suspectReplyMaxWords);
      if (checkAiText(text)) return fallback;

      // Code has the last word on cracking: only the culprit, only after the key clue.
      const mayCrack = suspect.is_culprit && keyClueOpen;
      if (out.cracked && !mayCrack) {
        return suspect.is_culprit
          ? { text: capWords(cleanAiText(suspect.lie ?? ""), AI_LIMITS.suspectReplyMaxWords), cracked: false, deflected: false }
          : fallback;
      }
      if (!suspect.is_culprit && soundsLikeConfession(text)) return fallback;

      const cracked = mayCrack && out.cracked;
      return { text, cracked, deflected: out.off_topic && !cracked };
    },

    async checkGate({ caseContent: c, clueId, answer }) {
      const clue = c.clues.find((cl) => cl.id === clueId);
      if (!clue || clue.unlock.type !== "concept_gate") throw new Error(`Clue ${clueId} has no gate`);
      const out = await callJson("gateCheck", buildGateSystem(c, clueId), buildGateUser(answer), GateOutput);
      if (out.verdict === "correct") return { verdict: "correct" };

      const nudge = capWords(cleanAiText(out.nudge), NUDGE_MAX_WORDS);
      const leaksAnswer = givesAway(nudge, clue.unlock.accepted_idea, clue.unlock.question);
      const safe = nudge && !checkAiText(nudge, culpritWords(c)) && !leaksAnswer;
      return { verdict: out.verdict, nudge: safe ? nudge : GENERIC_NUDGES[out.verdict] };
    },

    async gradeAccusation(input) {
      const c = input.caseContent;
      const out = await callJson("reasoningGrader", buildGraderSystem(c), buildGraderUser(input), GraderOutput);
      const correct = input.suspectId === c.solution.culprit_id;
      const scores = applyScoringCaps(
        { clue: out.clue as Band, concept: out.concept as Band, conclusion: out.conclusion as Band },
        { correctSuspect: correct, explanation: input.explanation, citedClueCount: input.citedClueIds.length, conceptNamed: input.conceptNamed },
      );
      const caught = out.misconception_caught && isMisconceptionCaught(scores, correct);

      // After a wrong accusation the feedback must not point at the culprit.
      const extra = correct ? [] : [...culpritWords(c), ...keyClueWords(c)];
      const lines = out.student_feedback.map((l) => capWords(cleanAiText(l), 25)).filter(Boolean);
      const linesOk = lines.length >= 2 && lines.slice(0, 2).every((l) => !checkAiText(l, extra));
      const student_feedback: [string, string] = linesOk ? [lines[0], lines[1]] : defaultStudentFeedback(c, correct, caught);

      const teacher = capWords(cleanAiText(out.teacher_feedback), 40);
      const teacher_feedback = teacher ? teacher : defaultTeacherFeedback(c, correct, caught, scores.clue + scores.concept + scores.conclusion);

      return { scores, misconception_caught: caught, student_feedback, teacher_feedback } satisfies GradeResult;
    },

    async generateCase(input) {
      // Returns raw JSON on purpose: the pipeline runs `validateCase` and feeds problems back.
      return callJson("caseGenerator", buildGeneratorSystem(), buildGeneratorUser(input, input.previousProblems), GeneratorOutput);
    },

    async regeneratePart({ caseContent: c, part, note }) {
      const system = buildPartSystem();
      const user = buildPartUser(c, part, note);
      // Every string is cleaned (no dashes, no markdown) before it reaches the case.
      if (part.kind === "suspect") {
        const o = await callJson("partRewriter", system, user, SuspectPartOutput);
        const clean = { ...o, name: cleanAiText(o.name), role: cleanAiText(o.role), what_they_did: cleanAiText(o.what_they_did), personality: cleanAiText(o.personality), lie: cleanAiText(o.lie), truths: o.truths.map(cleanAiText).filter(Boolean) };
        return applyPart(c, part, clean);
      }
      const o = await callJson("partRewriter", system, user, CluePartOutput);
      return applyPart(c, part, { text: cleanAiText(o.text), question: cleanAiText(o.question), accepted_idea: cleanAiText(o.accepted_idea) });
    },

    async auditCase(c) {
      const culpritId = c.solution.culprit_id;
      const run = (p: Persona) => callJson("caseAuditor", buildAuditSystem(c, p), buildAuditUser(c), AuditOutput);
      const [b, k] = await Promise.all([run("believer"), run("knower")]);
      const view = (o: AuditOutput) => ({
        identified_unique_culprit: o.identified_unique_culprit && o.picked === culpritId,
        picked: o.picked === "none" ? null : o.picked,
        reasoning: cleanAiText(o.reasoning),
      });
      const believer = view(b);
      const knower = view(k);
      return { passed: !believer.identified_unique_culprit && knower.identified_unique_culprit, believer, knower };
    },

    async writeReport(input) {
      const out = await callJson("reportWriter", buildReportSystem(), buildReportUser(input), ReportOutput);
      const known = new Set(input.teams.map((t) => t.name));
      const fallback = defaultReteach(input);
      const reteach = out.reteach.map((l) => cleanAiText(l)).filter(Boolean);
      return {
        summary: cleanAiText(out.summary),
        teams_needing_help: [...new Set(out.teams_needing_help.filter((n) => known.has(n)))],
        reteach: [reteach[0] ?? fallback[0], reteach[1] ?? fallback[1], reteach[2] ?? fallback[2]],
      } satisfies ReportSummary;
    },
  };
}

/* Helpers ----------------------------------------------------------------- */

const CONFESSION = /\b(i did it|it was me|my fault|i am guilty|i am to blame|i caused|i was wrong)\b/i;
function soundsLikeConfession(text: string): boolean {
  return CONFESSION.test(text.replace(/[’']/g, "").replace(/\bim\b/gi, "i am"));
}

/** Name and role words that would point at the culprit. */
function culpritWords(c: Case): string[] {
  const culprit = c.suspects.find((s) => s.is_culprit);
  if (!culprit) return [];
  const generic = new Set(["the", "a", "an", "mr", "mrs", "ms", "of", "and"]);
  return [...culprit.name.split(/\s+/), ...culprit.role.split(/\s+/)]
    .map((w) => w.toLowerCase().replace(/[^a-z]/g, ""))
    .filter((w) => w.length >= 3 && !generic.has(w));
}

/** The key clue as a whole phrase: quoting it back would hand over the answer. */
function keyClueWords(c: Case): string[] {
  const key = c.clues.find((cl) => cl.id === c.key_clue_id);
  return key ? [key.text.replace(/[.!?]+$/, "")] : [];
}

function defaultStudentFeedback(c: Case, correct: boolean, caught: boolean): [string, string] {
  if (caught) return ["You caught the lie with real science.", c.concept.one_line_truth];
  if (correct) return ["Right suspect, but your reasoning needs more.", "Link the key evidence to the science idea in your own words."];
  return ["Not quite. That suspect told the truth.", "Look for the clue that only makes sense with the science idea."];
}

function defaultTeacherFeedback(c: Case, correct: boolean, caught: boolean, total: number): string {
  if (caught) return `Caught the misconception: ${c.misconception.wrong_idea}`;
  if (correct) return `Right suspect, weak reasoning (${total}/6). Check the concept: ${c.concept.name}.`;
  return `Accused an innocent suspect. The idea "${c.misconception.wrong_idea}" may still be held.`;
}

function defaultReteach({ misconception: m }: Parameters<AiProvider["writeReport"]>[0]): [string, string, string] {
  return [`Ask the class: ${m.probe_question}`, `Show why it feels true: ${m.why_students_believe_it}`, `Then state the science: ${m.correct_idea}`];
}
