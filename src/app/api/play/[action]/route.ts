import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import type { z } from "zod";
import {
  accuse,
  askSuspect,
  attemptGate,
  GameError,
  getTeamView,
  joinTeam,
  rejoinTeam,
  submitCheck,
  takeHint,
} from "@/lib/game/engine";
import type { PlayErrorCode } from "@/lib/game/view-types";
import { AccuseBody, AskBody, CheckBody, GateBody, JoinBody, RejoinBody } from "@/lib/play/api-schemas";
import { allow, RATE } from "@/lib/play/rate-limit";
import { openTeamCookie, sealTeamId, TEAM_COOKIE, teamCookieOptions } from "@/lib/play/team-cookie";

/**
 * Student play API. Every student read and write goes through here, on the
 * server, with the service role. Responses carry only the redacted TeamView.
 * Errors are `{ ok: false, code }`; the client turns codes into kind words.
 */

export const dynamic = "force-dynamic";

const STATUS: Record<PlayErrorCode, number> = {
  bad_code: 404,
  bad_resume_code: 404,
  session_closed: 409,
  name_taken: 409,
  not_joined: 401,
  question_cap: 409,
  time_up: 409,
  case_over: 409,
  no_accusations: 409,
  no_hints: 409,
  already_open: 409,
  invalid: 400,
  too_long: 400,
  blocked_input: 422,
  not_started: 409,
  paused: 409,
  wellbeing: 422,
  rate_limited: 429,
  ai_unavailable: 503,
  server: 500,
};

function fail(code: PlayErrorCode) {
  return NextResponse.json({ ok: false, code }, { status: STATUS[code] });
}

async function ip(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
}

async function body<S extends z.ZodType>(req: Request, schema: S): Promise<z.infer<S>> {
  const json = await req.json().catch(() => null);
  const parsed = schema.safeParse(json);
  if (!parsed.success) throw new GameError("invalid");
  return parsed.data;
}

async function teamId(): Promise<string> {
  const id = openTeamCookie((await cookies()).get(TEAM_COOKIE)?.value);
  if (!id) throw new GameError("not_joined");
  if (!allow(`team:${id}`, RATE.actionsPerTeam)) throw new GameError("rate_limited");
  return id;
}

async function signIn(id: string) {
  (await cookies()).set(TEAM_COOKIE, sealTeamId(id), teamCookieOptions);
}

type Handler = (req: Request) => Promise<object>;

const POST_ACTIONS: Record<string, Handler> = {
  async join(req) {
    if (!allow(`join:${await ip()}`, RATE.joinPerIp)) throw new GameError("rate_limited");
    const b = await body(req, JoinBody);
    const { teamId: id, view } = await joinTeam(b);
    await signIn(id);
    return { view };
  },
  async rejoin(req) {
    if (!allow(`join:${await ip()}`, RATE.joinPerIp)) throw new GameError("rate_limited");
    const b = await body(req, RejoinBody);
    const { teamId: id, view } = await rejoinTeam(b.resumeCode);
    await signIn(id);
    return { view };
  },
  async leave() {
    (await cookies()).delete(TEAM_COOKIE);
    return {};
  },
  async ask(req) {
    const id = await teamId();
    const b = await body(req, AskBody);
    return askSuspect(id, b.suspectId, b.question);
  },
  async gate(req) {
    const id = await teamId();
    const b = await body(req, GateBody);
    return attemptGate(id, b.clueId, b.answer);
  },
  async hint() {
    return takeHint(await teamId());
  },
  async accuse(req) {
    const id = await teamId();
    return accuse(id, await body(req, AccuseBody));
  },
  async check(req) {
    const id = await teamId();
    const b = await body(req, CheckBody);
    return { view: await submitCheck(id, b.phase, b.answers) };
  },
};

async function run(fn: () => Promise<object>, ipBudget: { key: string; limit: number } = { key: "ip", limit: RATE.actionsPerIp }) {
  try {
    if (!allow(`${ipBudget.key}:${await ip()}`, ipBudget.limit)) return fail("rate_limited");
    return NextResponse.json({ ok: true, ...(await fn()) });
  } catch (e) {
    if (e instanceof GameError) return fail(e.code);
    console.error("[play api]", e);
    return fail("server");
  }
}

export async function POST(req: Request, ctx: { params: Promise<{ action: string }> }) {
  const handler = POST_ACTIONS[(await ctx.params).action];
  if (!handler) return NextResponse.json({ ok: false, code: "invalid" }, { status: 404 });
  return run(() => handler(req));
}

export async function GET(_req: Request, ctx: { params: Promise<{ action: string }> }) {
  if ((await ctx.params).action !== "state") return NextResponse.json({ ok: false, code: "invalid" }, { status: 404 });
  // Polling has its own budgets, so a class sharing one IP never starves real actions.
  return run(
    async () => {
      const id = openTeamCookie((await cookies()).get(TEAM_COOKIE)?.value);
      if (!id) throw new GameError("not_joined");
      if (!allow(`poll:${id}`, RATE.pollsPerTeam)) throw new GameError("rate_limited");
      return { view: await getTeamView(id) };
    },
    { key: "pollip", limit: RATE.pollsPerIp },
  );
}
