import "server-only";
import { AiOutputError } from "@/lib/ai/errors";
import { AI_LIMITS } from "@/lib/ai/models";
import type { AiProvider, GenerateCaseInput } from "@/lib/ai/provider";
import type { AuditReport, Misconception } from "@/lib/domain";
import type { Case } from "./schema";
import { validateCase } from "./validate";

/**
 * Case generation pipeline (brief sections 6 and 7.1):
 *   generate → Zod + content rules (`validateCase`) → two persona AI audit.
 * Any failure feeds its problems into the next attempt. After the first try
 * plus `caseAuditMaxRetries` retries, the teacher gets the last case (if one
 * passed validation) and a report of exactly what failed.
 */

export interface GeneratedCase {
  /** True only when the case passed validation and the audit. */
  ok: boolean;
  /** The last case that passed validation, even if its audit failed. Null if none did. */
  content: Case | null;
  audit_report: AuditReport;
}

export interface PipelineDeps {
  ai: AiProvider;
  bank: Misconception[];
  now?: () => Date;
}

export async function generateAuditedCase(input: GenerateCaseInput, deps: PipelineDeps): Promise<GeneratedCase> {
  const maxAttempts = 1 + AI_LIMITS.caseAuditMaxRetries;
  const now = deps.now ?? (() => new Date());
  let problems: string[] = [];
  let lastValid: Case | null = null;
  let report: AuditReport = emptyReport(0, now());

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    let raw: unknown;
    try {
      raw = await deps.ai.generateCase({ ...input, previousProblems: problems });
    } catch (e) {
      // A malformed answer is worth another try; anything else (network, scripted AI limits) is not.
      if (!(e instanceof AiOutputError)) throw e;
      problems = e.details.length ? e.details : [`The answer could not be used (${e.kind}).`];
      report = { ...emptyReport(attempt, now()), code_errors: problems };
      continue;
    }

    const v = validateCase(raw, deps.bank);
    if (!v.ok || !v.data) {
      problems = v.errors;
      report = { ...emptyReport(attempt, now()), code_errors: v.errors, code_warnings: v.warnings };
      continue;
    }
    lastValid = v.data;

    const audit = await deps.ai.auditCase(v.data);
    report = { ...audit, code_errors: [], code_warnings: v.warnings, attempts: attempt, audited_at: now().toISOString() };
    if (audit.passed) return { ok: true, content: v.data, audit_report: report };
    problems = auditProblems(audit);
  }

  return { ok: false, content: lastValid, audit_report: report };
}

/** Turns a failed audit into instructions for the next attempt. */
export function auditProblems(a: Pick<AuditReport, "believer" | "knower">): string[] {
  const out: string[] = [];
  if (a.believer.identified_unique_culprit) {
    out.push(
      `A student who believes the wrong idea could still pick the culprit. Their reasoning: "${a.believer.reasoning}" Make every story sound fine to a believer, so only the key clue plus the correct science points to the culprit.`,
    );
  }
  if (!a.knower.identified_unique_culprit) {
    out.push(
      `A student who knows the science could not single out the culprit (picked ${a.knower.picked ?? "nobody"}). Their reasoning: "${a.knower.reasoning}" Make the key clue clearly contradict the culprit's lie, and make sure no innocent story fits the evidence as badly.`,
    );
  }
  return out;
}

function emptyReport(attempts: number, at: Date): AuditReport {
  const none = { identified_unique_culprit: false, picked: null, reasoning: "" };
  return { passed: false, believer: none, knower: none, code_errors: [], code_warnings: [], attempts, audited_at: at.toISOString() };
}
