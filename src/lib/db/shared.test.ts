import { beforeEach, expect, it, vi } from "vitest";

/** A stand in for Redis that follows the two scripts in shared.ts. */
let row = { v: "0", d: "" };

vi.mock("@/lib/env", () => ({ env: { KV_REST_API_URL: "https://redis.test", KV_REST_API_TOKEN: "t" } }));

beforeEach(() => {
  row = { v: "0", d: "" };
  vi.resetModules();
  vi.stubGlobal("fetch", async (_url: string, init: { body: string }) => {
    const [, script, , , version, data] = JSON.parse(init.body) as string[];
    await new Promise((r) => setTimeout(r, Math.random() * 3));
    let result: unknown;
    if (script.includes("HSET")) {
      result = version === row.v ? 1 : 0;
      if (result) row = { v: String(Number(row.v) + 1), d: data };
    } else result = version === row.v ? [row.v] : [row.v, row.d];
    return new Response(JSON.stringify({ result }));
  });
});

async function instance() {
  vi.resetModules();
  return (await import("./shared")).sharedRepository;
}

const klass = (n: number) => ({ teacher_id: "t1", name: `Class ${n}`, grade: 6, join_code: `CODE${n}` }) as never;

it("shares writes between server instances", async () => {
  const [a, b] = [await instance(), await instance()];
  const made = await a.createClass(klass(1));
  expect(await b.getClass(made.id)).toEqual(made);
  expect((await b.listLibraryCases()).length).toBeGreaterThan(0);
});

it("keeps every write when instances write at once", async () => {
  const [a, b] = [await instance(), await instance()];
  await Promise.all(Array.from({ length: 12 }, (_, i) => (i % 2 ? a : b).createClass(klass(i))));
  expect(await a.listClasses("t1")).toHaveLength(12);
});

it("still refuses a taken join code across instances", async () => {
  const [a, b] = [await instance(), await instance()];
  const done = await Promise.allSettled([a.createClass(klass(1)), b.createClass(klass(1))]);
  expect(done.filter((d) => d.status === "fulfilled")).toHaveLength(1);
});
