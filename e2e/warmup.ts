/**
 * Runs once before the suite. The dev server compiles each route on first
 * use, which can take many seconds while four workers compete for it. Asking
 * for every route here keeps those first compiles out of test timeouts.
 */
export default async function warmup() {
  const base = `http://localhost:${process.env.E2E_PORT ?? 3100}`;
  const get = (path: string) => fetch(`${base}${path}`, { redirect: "manual" }).catch(() => null);
  const post = (path: string, body: unknown) =>
    fetch(`${base}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);

  await Promise.all([get("/"), get("/play"), get("/play/case"), get("/dev/tokens"), get("/dev/seed")]);
  await Promise.all([get("/teacher"), get("/teacher/login"), get("/teacher/run"), get("/teacher/cases"), get("/teacher/cases/new"), get("/teacher/cases/00000000-0000-4000-8000-000000000001")]);
  await Promise.all([get("/teacher/sessions/00000000-0000-4000-c000-000000000001"), get("/teacher/sessions/00000000-0000-4000-c000-000000000001/report")]);
  await post("/api/play/join", { code: "ZZZZ22", teamName: "Warmup", members: [{ nickname: "Warm", role: "detective" }] });
  await get("/api/play/state");
}
