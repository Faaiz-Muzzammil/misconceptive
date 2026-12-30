import "server-only";
import { z } from "zod";

/**
 * Server environment, parsed once. LOCAL_MODE defaults to on when there is
 * no Anthropic key or no Supabase project, so a fresh clone always runs.
 */
const bool = z
  .enum(["true", "false", "1", "0"])
  .optional()
  .transform((v) => (v === undefined ? undefined : v === "true" || v === "1"));

const schema = z.object({
  LOCAL_MODE: bool,
  /** Tests only: fills the in-memory store with classes and past sessions. */
  TEST_FIXTURES: bool,
  ANTHROPIC_API_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1).optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  /** Redis (Upstash REST). Shares the LOCAL_MODE store between server instances on Vercel. */
  KV_REST_API_URL: z.string().url().optional(),
  KV_REST_API_TOKEN: z.string().min(1).optional(),
  /** Signs the team cookie. Required outside LOCAL_MODE; at least 32 characters. */
  SESSION_SECRET: z.string().min(32).optional(),
  /** Which AI runs: the scripted mock or Claude. See `aiProvider` below. */
  AI_PROVIDER: z.enum(["mock", "claude"]).optional(),
});

const parsed = schema.parse({
  LOCAL_MODE: process.env.LOCAL_MODE || undefined,
  TEST_FIXTURES: process.env.TEST_FIXTURES || undefined,
  ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY || undefined,
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || undefined,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || undefined,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY || undefined,
  KV_REST_API_URL: process.env.KV_REST_API_URL || undefined,
  KV_REST_API_TOKEN: process.env.KV_REST_API_TOKEN || undefined,
  SESSION_SECRET: process.env.SESSION_SECRET || undefined,
  AI_PROVIDER: process.env.AI_PROVIDER || undefined,
});

const hasSupabase = Boolean(parsed.NEXT_PUBLIC_SUPABASE_URL && parsed.SUPABASE_SERVICE_ROLE_KEY);

/**
 * AI provider. An explicit AI_PROVIDER wins. Otherwise Claude runs when an
 * Anthropic key is set and LOCAL_MODE is not forced on, so a teacher can try
 * real AI on the in-memory store before Supabase exists. Tests and the e2e
 * suite set LOCAL_MODE=true and always get the deterministic mock.
 */
function pickAiProvider(): "mock" | "claude" {
  if (parsed.AI_PROVIDER === "claude" && !parsed.ANTHROPIC_API_KEY) {
    throw new Error("AI_PROVIDER=claude needs ANTHROPIC_API_KEY.");
  }
  if (parsed.AI_PROVIDER) return parsed.AI_PROVIDER;
  return parsed.ANTHROPIC_API_KEY && parsed.LOCAL_MODE !== true ? "claude" : "mock";
}

export const env = {
  ...parsed,
  localMode: parsed.LOCAL_MODE ?? !(hasSupabase && parsed.ANTHROPIC_API_KEY),
  hasSupabase,
  aiProvider: pickAiProvider(),
};
