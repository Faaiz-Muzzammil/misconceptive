import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { env } from "@/lib/env";
import { createClaudeProvider } from "./claude";
import { mockProvider } from "./mock";
import type { AiProvider } from "./provider";

let claude: AiProvider | null = null;

/**
 * The single entry point for AI. `env.aiProvider` decides: the deterministic
 * mock (LOCAL_MODE, tests, no key) or Claude. The client is built once.
 */
export function getAi(): AiProvider {
  if (env.aiProvider === "mock") return mockProvider;
  claude ??= createClaudeProvider(new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }));
  return claude;
}

export type { AiProvider } from "./provider";
