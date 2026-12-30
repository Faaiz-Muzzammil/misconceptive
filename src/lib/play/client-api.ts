import type { PlayErrorCode, TeamView } from "@/lib/game/view-types";
import type { AccuseBody, CheckBody, JoinBody } from "./api-schemas";

/**
 * Browser side of /api/play. Every call resolves to the server's fresh
 * TeamView (plus extras) or throws a PlayApiError the machines understand.
 */

export type ClientErrorCode = PlayErrorCode | "offline";

export class PlayApiError extends Error {
  constructor(readonly code: ClientErrorCode) {
    super(code);
  }
}

async function call<T>(action: string, init?: { body?: unknown; method?: "GET" | "POST" }): Promise<T> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) throw new PlayApiError("offline");
  let res: Response;
  try {
    res = await fetch(`/api/play/${action}`, {
      method: init?.method ?? "POST",
      headers: init?.body ? { "content-type": "application/json" } : undefined,
      body: init?.body ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new PlayApiError("offline");
  }
  const json = (await res.json().catch(() => null)) as ({ ok: true } & T) | { ok: false; code: PlayErrorCode } | null;
  if (!json) throw new PlayApiError("server");
  if (!json.ok) throw new PlayApiError(json.code);
  return json;
}

export const playApi = {
  join: (b: JoinBody) => call<{ view: TeamView }>("join", { body: b }),
  rejoin: (resumeCode: string) => call<{ view: TeamView }>("rejoin", { body: { resumeCode } }),
  leave: () => call<object>("leave", { body: {} }),
  state: () => call<{ view: TeamView }>("state", { method: "GET" }),
  ask: (suspectId: string, question: string) => call<{ view: TeamView; reply: { text: string; cracked: boolean } }>("ask", { body: { suspectId, question } }),
  gate: (clueId: string, answer: string) =>
    call<{ view: TeamView; verdict: "correct" | "partial" | "incorrect"; nudge: string | null }>("gate", { body: { clueId, answer } }),
  hint: () => call<{ view: TeamView; hint: string }>("hint", { body: {} }),
  accuse: (b: AccuseBody) => call<{ view: TeamView; accusationId: string }>("accuse", { body: b }),
  check: (b: CheckBody) => call<{ view: TeamView }>("check", { body: b }),
};

export type PlayApi = typeof playApi;

export function errorCode(e: unknown): ClientErrorCode {
  return e instanceof PlayApiError ? e.code : "server";
}
