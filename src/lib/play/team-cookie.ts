import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";

/**
 * Students have no accounts. After joining, the device holds one httpOnly
 * cookie naming its team, signed so it cannot be edited to another team.
 */
export const TEAM_COOKIE = "mc_team";
export const TEAM_COOKIE_MAX_AGE = 60 * 60 * 8; // one school day

const LOCAL_SECRET = "misconceptive-local-mode-only-secret-not-for-production";

function secret(): string {
  if (env.SESSION_SECRET) return env.SESSION_SECRET;
  if (env.localMode) return LOCAL_SECRET;
  throw new Error("SESSION_SECRET is required when LOCAL_MODE is off.");
}

function sign(value: string): string {
  return createHmac("sha256", secret()).update(value).digest("base64url");
}

export function sealTeamId(teamId: string): string {
  return `${teamId}.${sign(teamId)}`;
}

export function openTeamCookie(raw: string | undefined): string | null {
  if (!raw) return null;
  const i = raw.lastIndexOf(".");
  if (i <= 0) return null;
  const id = raw.slice(0, i);
  const given = Buffer.from(raw.slice(i + 1));
  const expected = Buffer.from(sign(id));
  return given.length === expected.length && timingSafeEqual(given, expected) ? id : null;
}

export const teamCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: TEAM_COOKIE_MAX_AGE,
};
