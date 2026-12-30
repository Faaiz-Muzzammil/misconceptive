import "server-only";
import { env } from "@/lib/env";
import { memoryRepository, runOnSnapshot } from "./memory";
import type { Repository } from "./repository";

/**
 * The LOCAL_MODE store for a host that runs many server instances, such as
 * Vercel. Memory is not shared there, so the whole store is one JSON snapshot
 * in Redis (Upstash REST API) with a version number. Reads fetch the snapshot
 * only when the version has moved. Writes save only if nobody else wrote
 * first; otherwise they run again on the newer snapshot.
 *
 * Sized for a small live event, not for many schools. Supabase is for that.
 */
const KEY = `misconceptive:store:${env.TEST_FIXTURES ? "fixtures" : "main"}`;
const MAX_TRIES = 25;

const READ = `
local v = redis.call('HGET', KEYS[1], 'v') or '0'
if v == ARGV[1] then return {v} end
return {v, redis.call('HGET', KEYS[1], 'd') or ''}`;

const WRITE = `
local v = redis.call('HGET', KEYS[1], 'v') or '0'
if v ~= ARGV[1] then return 0 end
redis.call('HSET', KEYS[1], 'v', tostring(tonumber(v) + 1), 'd', ARGV[2])
return 1`;

async function evalScript<T>(script: string, ...args: string[]): Promise<T> {
  const res = await fetch(env.KV_REST_API_URL!, {
    method: "POST",
    headers: { Authorization: `Bearer ${env.KV_REST_API_TOKEN}` },
    body: JSON.stringify(["EVAL", script, "1", KEY, ...args]),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  const json = (await res.json()) as { result?: T; error?: string };
  if (!res.ok || json.error) throw new Error(`Shared store failed: ${json.error ?? res.status}`);
  return json.result as T;
}

interface Snapshot {
  version: string;
  data: string;
}

let cached: Snapshot | null = null;

async function pull(): Promise<Snapshot> {
  const known = cached;
  const [version, data] = await evalScript<[string, string?]>(READ, known?.version ?? "none");
  if (data === undefined && known) return known;
  const next = { version, data: data ?? "" };
  if (!cached || Number(next.version) > Number(cached.version)) cached = next;
  return next;
}

type Method = (...args: unknown[]) => Promise<unknown>;

function share(method: Method): Method {
  return async (...args) => {
    for (let i = 0; i < MAX_TRIES; i++) {
      const before = await pull();
      const { result, data } = runOnSnapshot(before.data, () => method(...args));
      const value = await result; // A ConflictError leaves here, before anything is saved.
      if (data === null) return value;
      if ((await evalScript<number>(WRITE, before.version, data)) === 1) return value;
      await new Promise((r) => setTimeout(r, Math.random() * 40 * (i + 1)));
    }
    throw new Error("Shared store is too busy");
  };
}

export const sharedRepository = Object.fromEntries(
  Object.entries(memoryRepository).map(([name, v]) => [name, typeof v === "function" ? share(v as Method) : v]),
) as unknown as Repository;
