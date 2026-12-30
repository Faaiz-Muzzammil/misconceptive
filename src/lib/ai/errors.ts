/** The model answered, but not with something we can use. Callers fall back or retry. */
export class AiOutputError extends Error {
  constructor(
    readonly kind: "refusal" | "truncated" | "no_text" | "bad_json" | "bad_shape",
    readonly details: string[] = [],
  ) {
    super(`AI output unusable: ${kind}${details.length ? ` (${details.slice(0, 3).join("; ")})` : ""}`);
  }
}
