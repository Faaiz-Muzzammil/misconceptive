import "server-only";

/**
 * Small fixed window rate limiter, per key, in memory. Good enough for one
 * server and for LOCAL_MODE; a shared store replaces it in Phase 7.
 */
const g = globalThis as typeof globalThis & { __mcRate?: Map<string, { count: number; reset: number }> };

export function allow(key: string, limit: number, windowMs = 60_000, now = Date.now()): boolean {
  g.__mcRate ??= new Map();
  const hit = g.__mcRate.get(key);
  if (!hit || hit.reset <= now) {
    g.__mcRate.set(key, { count: 1, reset: now + windowMs });
    return true;
  }
  if (hit.count >= limit) return false;
  hit.count += 1;
  return true;
}

/** Per minute. Asking is the costly call, so it has the tightest budget. */
export const RATE = {
  joinPerIp: 20,
  actionsPerIp: 120,
  actionsPerTeam: 40,
  /** Devices poll for pause, end and teacher hints every few seconds. A whole class can share one school IP. */
  pollsPerTeam: 30,
  pollsPerIp: 900,
} as const;
