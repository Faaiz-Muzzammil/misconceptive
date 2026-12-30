import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  AccusationRow,
  CaseRow,
  CheckAnswerRow,
  CheckRow,
  ClassRow,
  EventRow,
  Misconception,
  SessionRow,
  TeacherOverride,
  TeacherRow,
  TeamRow,
  Topic,
} from "@/lib/domain";
import { env } from "@/lib/env";
import { ConflictError, type Repository } from "./repository";

/**
 * Supabase adapter. Uses the service role key, so it must only run on the
 * server. Student routes have no Supabase session at all; teacher routes
 * authenticate the teacher first and check ownership in src/lib/teacher
 * before calling here. RLS still guards every table against direct access.
 *
 * Written against supabase/migrations. LOCAL_MODE uses the memory adapter.
 */
let client: SupabaseClient | null = null;

function db(): SupabaseClient {
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("Supabase is not configured. Set the Supabase keys or turn on LOCAL_MODE.");
  }
  client ??= createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}

function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

/** Postgres unique violation → ConflictError, anything else rethrown. */
function mustWrite<T>(res: { data: T | null; error: { message: string; code?: string } | null }): T {
  if (res.error?.code === "23505") throw new ConflictError(res.error.message);
  return must(res);
}

/** Supabase returns at most this many rows per request unless the project says otherwise. */
const PAGE = 1000;
/** Ids per `in` filter, so the request URL stays short. */
const ID_CHUNK = 100;

/**
 * Reads every row for a list of ids, in chunks of ids and pages of rows.
 * A single select stops at PAGE rows without an error, which would quietly
 * drop events from reports. `page` must use a total order.
 */
async function readAll<T>(ids: string[], page: (chunk: string[], from: number, to: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let i = 0; i < ids.length; i += ID_CHUNK) {
    const chunk = ids.slice(i, i + ID_CHUNK);
    for (let from = 0; ; ) {
      const rows = (must(await page(chunk, from, from + PAGE - 1)) ?? []) as T[];
      out.push(...rows);
      // Stop on an empty page, not a short one: the project may set a lower row limit.
      if (rows.length === 0) break;
      from += rows.length;
    }
  }
  return out;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const supabaseRepository: Repository = {
  kind: "supabase",
  async listTopics() {
    return must(await db().from("topics").select("*").order("grade")) as Topic[];
  },
  async listMisconceptions(topicId) {
    const q = db().from("misconceptions").select("*");
    return must(await (topicId ? q.eq("topic_id", topicId) : q)) as Misconception[];
  },
  async getMisconception(id) {
    return must(await db().from("misconceptions").select("*").eq("id", id).maybeSingle()) as Misconception | null;
  },
  async listLibraryCases() {
    return must(await db().from("cases").select("*").eq("is_library", true).eq("status", "published").order("number")) as CaseRow[];
  },
  async getCase(idOrSlug) {
    const col = UUID.test(idOrSlug) ? "id" : "slug";
    return must(await db().from("cases").select("*").eq(col, idOrSlug).maybeSingle()) as CaseRow | null;
  },
  async getChecks(caseId) {
    return must(await db().from("checks").select("*").eq("case_id", caseId)) as CheckRow[];
  },

  async findActiveSessionByJoinCode(code) {
    const klass = must(await db().from("classes").select("*").eq("join_code", code.toUpperCase()).maybeSingle()) as ClassRow | null;
    if (!klass) return null;
    const session = must(
      await db().from("sessions").select("*").eq("class_id", klass.id).in("status", ["lobby", "live", "paused"]).maybeSingle(),
    ) as SessionRow | null;
    return session ? { session, klass } : null;
  },
  async getSession(id) {
    return must(await db().from("sessions").select("*").eq("id", id).maybeSingle()) as SessionRow | null;
  },
  async createTeam(team) {
    return mustWrite(await db().from("teams").insert(team).select("*").single()) as TeamRow;
  },
  async getTeam(id) {
    if (!UUID.test(id)) return null;
    return must(await db().from("teams").select("*").eq("id", id).maybeSingle()) as TeamRow | null;
  },
  async getTeamByResumeCode(code) {
    return must(await db().from("teams").select("*").eq("resume_code", code.toUpperCase()).maybeSingle()) as TeamRow | null;
  },
  async appendEvents(teamId, events) {
    const rows = events.map((e) => ({ team_id: teamId, type: e.type, payload: e.payload }));
    return must(await db().from("events").insert(rows).select("*")) as EventRow[];
  },
  async listEvents(teamId) {
    return must(await db().from("events").select("*").eq("team_id", teamId).order("seq")) as EventRow[];
  },
  async createAccusation(row) {
    return mustWrite(await db().from("accusations").insert(row).select("*").single()) as AccusationRow;
  },
  async saveCheckAnswers(row) {
    return mustWrite(await db().from("check_answers").insert(row).select("*").single()) as CheckAnswerRow;
  },

  /* Teacher side ---------------------------------------------------------- */

  async getTeacher(id) {
    if (!UUID.test(id)) return null;
    return must(await db().from("teachers").select("*").eq("id", id).maybeSingle()) as TeacherRow | null;
  },
  async upsertTeacher(row) {
    return must(await db().from("teachers").upsert(row).select("*").single()) as TeacherRow;
  },
  async listClasses(teacherId) {
    return must(await db().from("classes").select("*").eq("teacher_id", teacherId).order("created_at")) as ClassRow[];
  },
  async getClass(id) {
    if (!UUID.test(id)) return null;
    return must(await db().from("classes").select("*").eq("id", id).maybeSingle()) as ClassRow | null;
  },
  async createClass(row) {
    return mustWrite(await db().from("classes").insert(row).select("*").single()) as ClassRow;
  },
  async listSessions(classIds) {
    if (!classIds.length) return [];
    return must(await db().from("sessions").select("*").in("class_id", classIds).order("created_at", { ascending: false })) as SessionRow[];
  },
  async createSession(row) {
    return mustWrite(await db().from("sessions").insert(row).select("*").single()) as SessionRow;
  },
  async updateSession(id, patch) {
    return mustWrite(await db().from("sessions").update(patch).eq("id", id).select("*").single()) as SessionRow;
  },
  async listTeams(sessionId) {
    return must(await db().from("teams").select("*").eq("session_id", sessionId).order("created_at")) as TeamRow[];
  },
  async listTeamsForSessions(sessionIds) {
    return readAll<TeamRow>(sessionIds, (ids, from, to) =>
      db().from("teams").select("*").in("session_id", ids).order("created_at").order("id").range(from, to),
    );
  },
  async listEventsForTeams(teamIds) {
    return readAll<EventRow>(teamIds, (ids, from, to) => db().from("events").select("*").in("team_id", ids).order("seq").range(from, to));
  },
  async listAccusations(teamIds) {
    return readAll<AccusationRow>(teamIds, (ids, from, to) =>
      db().from("accusations").select("*").in("team_id", ids).order("created_at").order("id").range(from, to),
    );
  },
  async setTeacherOverride(accusationId, override: TeacherOverride | null) {
    return must(await db().from("accusations").update({ teacher_override: override }).eq("id", accusationId).select("*").single()) as AccusationRow;
  },
  async listCasesForTeacher(teacherId) {
    if (!UUID.test(teacherId)) return this.listLibraryCases();
    return must(
      await db().from("cases").select("*").or(`and(is_library.eq.true,status.eq.published),created_by.eq.${teacherId}`).order("number"),
    ) as CaseRow[];
  },
  async createCase(row) {
    return mustWrite(await db().from("cases").insert(row).select("*").single()) as CaseRow;
  },
  async updateCase(id, patch) {
    return must(await db().from("cases").update(patch).eq("id", id).select("*").single()) as CaseRow;
  },
};
