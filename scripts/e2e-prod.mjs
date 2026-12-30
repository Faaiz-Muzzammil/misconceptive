/**
 * Builds in LOCAL_MODE into .next-e2e, then runs Playwright against
 * `next start`. Separate build folder, so it can run beside `npm run dev`.
 * Extra arguments go to Playwright, e.g. `npm run test:e2e:prod -- e2e/teacher.spec.ts`.
 */
import { spawnSync } from "node:child_process";

const env = { ...process.env, LOCAL_MODE: "true", TEST_FIXTURES: "true", NEXT_DIST_DIR: ".next-e2e", E2E_PROD: "1" };
const run = (cmd, args) => {
  const r = spawnSync(cmd, args, { stdio: "inherit", env, shell: process.platform === "win32" });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

run("npx", ["next", "build"]);
run("npx", ["playwright", "test", ...process.argv.slice(2)]);
