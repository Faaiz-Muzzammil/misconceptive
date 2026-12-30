import { type Browser, expect, type Page, test } from "@playwright/test";

test.use({ reducedMotion: "reduce" });

/** The teacher works on a laptop or projector; students on phones (the project default). */
async function teacherPage(browser: Browser): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  return ctx.newPage();
}

const uid = () => `${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;

async function answerCheck(page: Page) {
  await expect(page.getByText("Question 3 of 3")).toBeVisible({ timeout: 15_000 });
  for (const q of await page.getByRole("listitem").filter({ has: page.getByText(/Question \d of 3/) }).all()) {
    await q.getByRole("group").first().locator("label").nth(1).click();
    await q.getByRole("group").last().locator("label").nth(1).click();
  }
  await page.getByRole("button", { name: "Done" }).click();
}

test("teacher runs a whole session: class, lobby, start, pause, hint, end, report, CSV", async ({ browser, page: student }) => {
  test.setTimeout(180_000);
  const teacher = await teacherPage(browser);

  // Local mode has no accounts: the sign in page goes straight to the desk.
  await teacher.goto("/teacher/login");
  await expect(teacher.getByRole("heading", { level: 1, name: "Your classes" })).toBeVisible({ timeout: 30_000 });

  // Add a class and read its code.
  const className = `E2E ${uid()}`;
  await teacher.getByLabel("Class name").fill(className);
  await teacher.getByRole("button", { name: "Add class" }).click();
  const created = teacher.getByText(/Class added\. Its code is [A-Z2-9]{6}\./);
  // The first server action compiles on first use in dev.
  await expect(created).toBeVisible({ timeout: 45_000 });
  const code = (await created.textContent())!.match(/[A-Z2-9]{6}/)![0];

  // Run a case with that class.
  const card = teacher.getByRole("listitem").filter({ hasText: className });
  await card.getByRole("link", { name: "Run a case here" }).click();
  await expect(teacher.getByRole("heading", { name: "Set up a session" })).toBeVisible({ timeout: 30_000 });
  await expect(teacher.getByLabel("Class")).toHaveValue(/.+/);
  await teacher.getByLabel("Minutes on the clock").fill("20");
  await teacher.getByRole("button", { name: "Open the lobby" }).click();
  await expect(teacher).toHaveURL(/\/teacher\/sessions\/[\w-]+$/, { timeout: 30_000 });
  await expect(teacher.getByText(code, { exact: true })).toBeVisible();
  await expect(teacher.getByText("Lobby", { exact: true })).toBeVisible();

  // A student team joins and waits in the lobby after the warm up.
  const team = `Owls ${uid()}`;
  await student.goto("/play");
  await student.getByRole("textbox", { name: "Class code" }).fill(code);
  await student.getByLabel("Team name").fill(team);
  await student.getByLabel("Name 1").fill("Ayesha");
  await student.getByRole("button", { name: "Open the case" }).click();
  await expect(student).toHaveURL(/\/play\/case$/, { timeout: 30_000 });
  await answerCheck(student);
  await expect(student.getByText("Your teacher will start it soon.")).toBeVisible();
  await expect(student.getByRole("button", { name: "Start investigating" })).toBeDisabled();

  // The teacher sees the team, then starts the case.
  await expect(teacher.getByRole("heading", { name: team })).toBeVisible({ timeout: 15_000 });
  await teacher.getByRole("button", { name: "Start the case" }).click();
  await expect(teacher.getByRole("button", { name: "Pause for everyone" })).toBeVisible();
  await expect(student.getByRole("button", { name: "Start investigating" })).toBeEnabled({ timeout: 15_000 });
  await student.getByRole("button", { name: "Start investigating" }).click();

  // Pause covers every screen; resume clears it.
  await teacher.getByRole("button", { name: "Pause for everyone" }).click();
  await expect(student.getByRole("dialog", { name: "Paused" })).toBeVisible({ timeout: 15_000 });
  await teacher.getByRole("button", { name: "Resume" }).click();
  await expect(student.getByRole("dialog", { name: "Paused" })).toHaveCount(0, { timeout: 15_000 });

  // A pushed hint reaches the team.
  await teacher.getByLabel("Hint for every team").fill("Look at which plants changed colour.");
  await teacher.getByRole("button", { name: "Send to every team" }).click();
  await expect(teacher.getByText("Sent to 1 team.")).toBeVisible();
  await expect(student.getByText("Look at which plants changed colour.")).toBeVisible({ timeout: 15_000 });
  await student.getByRole("button", { name: "Got it" }).click();

  // End asks first, then closes the case for the team.
  await teacher.getByRole("button", { name: "End the case" }).click();
  await expect(teacher.getByRole("alertdialog", { name: "End the case for every team?" })).toBeVisible();
  await teacher.getByRole("button", { name: "Keep playing" }).click();
  await teacher.getByRole("button", { name: "End the case" }).click();
  await teacher.getByRole("alertdialog").getByRole("button", { name: "End the case" }).click();
  await expect(teacher.getByRole("button", { name: "Write the report" })).toBeVisible({ timeout: 15_000 });
  await expect(student.getByRole("heading", { name: "Last check" })).toBeVisible({ timeout: 15_000 });

  // Report: summary, heatmap, CSV.
  await teacher.getByRole("button", { name: "Write the report" }).click();
  await expect(teacher.getByRole("link", { name: "Open the report" })).toBeVisible({ timeout: 15_000 });
  await teacher.getByRole("link", { name: "Open the report" }).click();
  await expect(teacher.getByRole("heading", { name: "Who caught which idea" })).toBeVisible({ timeout: 30_000 });
  await expect(teacher.getByRole("row", { name: new RegExp(team) })).toContainText("No accusation");
  await expect(teacher.getByText(/0 of 1 teams caught/)).toBeVisible();

  const csvHref = await teacher.getByRole("link", { name: "Download CSV" }).getAttribute("href");
  const res = await teacher.request.get(csvHref!);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("text/csv");
  expect(await res.text()).toContain(team);

  await teacher.context().close();
});

test("teacher pages refuse a session that is not theirs", async ({ browser }) => {
  test.setTimeout(90_000);
  const teacher = await teacherPage(browser);
  await teacher.goto("/teacher/sessions/00000000-0000-4000-c000-0000000000ff");
  await expect(teacher.getByText(/could not be found|404/i).first()).toBeVisible({ timeout: 30_000 });
  const res = await teacher.request.get("/api/teacher/sessions/00000000-0000-4000-c000-0000000000ff/live");
  expect(res.status()).toBe(404);
  await teacher.context().close();
});

test("case library filters, and a library case opens read only with a student preview", async ({ browser }) => {
  test.setTimeout(90_000);
  const teacher = await teacherPage(browser);
  await teacher.goto("/teacher/cases?grade=7");
  await expect(teacher.getByRole("heading", { level: 1, name: "Cases" })).toBeVisible({ timeout: 30_000 });
  await expect(teacher.getByRole("status").filter({ hasText: /case/ })).toBeVisible();
  await teacher.getByRole("link", { name: "Open" }).first().click();
  await expect(teacher.getByLabel("What students see")).toBeVisible({ timeout: 45_000 });
  await expect(teacher.getByText("Fairness audit")).toBeVisible();
  await expect(teacher.getByRole("button", { name: "Edit" })).toHaveCount(0);
  await expect(teacher.getByRole("link", { name: "Run this case" })).toBeVisible();
  await teacher.context().close();
});

test("builder: write a case, edit it, audit, publish", async ({ browser }) => {
  test.setTimeout(120_000);
  const teacher = await teacherPage(browser);
  await teacher.goto("/teacher/cases/new");
  await expect(teacher.getByRole("group", { name: "Pick a topic" })).toBeVisible({ timeout: 45_000 });
  await teacher.getByRole("button", { name: /Photosynthesis/ }).first().click();
  await teacher.getByRole("main").getByRole("radio").first().check();
  await teacher.getByRole("button", { name: "Write the case" }).click();
  await expect(teacher).toHaveURL(/\/teacher\/cases\/(?!new$)[\w-]+$/, { timeout: 45_000 });
  await expect(teacher.getByText("Fair: only science finds the culprit.")).toBeVisible({ timeout: 45_000 });

  await teacher.getByRole("button", { name: "Edit" }).click();
  await teacher.getByLabel("Hook").fill("The mint on the roof went pale in one week.");
  await teacher.getByRole("button", { name: "Save changes" }).click();
  await expect(teacher.getByText("The case changed since the last audit.", { exact: false }).first()).toBeVisible({ timeout: 15_000 });
  await teacher.getByRole("button", { name: "Run the audit" }).click();
  await expect(teacher.getByRole("button", { name: "Publish" })).toBeVisible({ timeout: 15_000 });
  await teacher.getByRole("button", { name: "Publish" }).click();
  await expect(teacher.getByText("Published. You can now run this case with any class.")).toBeVisible({ timeout: 15_000 });
  await teacher.context().close();
});
