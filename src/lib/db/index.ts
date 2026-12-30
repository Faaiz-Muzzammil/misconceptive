import "server-only";
import { env } from "@/lib/env";
import { memoryRepository } from "./memory";
import type { Repository } from "./repository";
import { sharedRepository } from "./shared";
import { supabaseRepository } from "./supabase";

export function getRepository(): Repository {
  if (!env.localMode && env.hasSupabase) return supabaseRepository;
  return env.KV_REST_API_URL && env.KV_REST_API_TOKEN ? sharedRepository : memoryRepository;
}

export { ConflictError, type Repository } from "./repository";
