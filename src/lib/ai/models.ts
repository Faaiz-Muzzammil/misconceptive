/**
 * Every model name used by the app lives here (brief section 4).
 * Cheap model for high volume chat and gate checks; the stronger model only
 * for case generation, the audit, reasoning grading and the report.
 */
export const MODELS = {
  suspectChat: "claude-haiku-5-5",
  gateCheck: "claude-haiku-5-5",
  caseGenerator: "claude-opus-5-5",
  partRewriter: "claude-opus-5-5",
  caseAuditor: "claude-opus-5-5",
  reasoningGrader: "claude-opus-5-5",
  reportWriter: "claude-opus-5-5",
} as const;

export type ModelRole = keyof typeof MODELS;

/**
 * Per call settings. `timeoutMs` is the hard wall for one request (the SDK
 * gets one retry inside it). `effort` trades depth for speed and cost; chat
 * and gates run at low effort with thinking off so replies feel instant.
 */
export const CALL_SETTINGS: Record<ModelRole, { maxTokens: number; timeoutMs: number; effort: "low" | "medium" | "high"; thinking: boolean }> = {
  suspectChat: { maxTokens: 400, timeoutMs: 15_000, effort: "low", thinking: false },
  gateCheck: { maxTokens: 300, timeoutMs: 15_000, effort: "low", thinking: false },
  reasoningGrader: { maxTokens: 4_000, timeoutMs: 45_000, effort: "medium", thinking: true },
  caseAuditor: { maxTokens: 4_000, timeoutMs: 60_000, effort: "medium", thinking: true },
  reportWriter: { maxTokens: 3_000, timeoutMs: 60_000, effort: "medium", thinking: true },
  caseGenerator: { maxTokens: 16_000, timeoutMs: 180_000, effort: "medium", thinking: true },
  partRewriter: { maxTokens: 4_000, timeoutMs: 90_000, effort: "medium", thinking: true },
};

/** Hard limits that keep the app free to run. */
export const AI_LIMITS = {
  suspectReplyMaxWords: 40,
  questionsPerTeamDefault: 12,
  accusationsPerTeamDefault: 2,
  requestTimeoutMs: 15_000,
  caseAuditMaxRetries: 2,
} as const;
