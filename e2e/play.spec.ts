import { expect, type Page, test } from "@playwright/test";

test.use({ reducedMotion: "reduce" });

/** Unique team names keep runs apart, since the store lives in memory. */
const teamName = () => `Team ${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;

async function join(page: Page, name = teamName()) {
  await page.goto("/play");
  await page.getByRole("textbox", { name: "Class code" }).fill("GARDEN");
  await page.getByLabel("Team name").fill(name);
  await page.getByLabel("Name 1").fill("Ayesha");
  await page.getByLabel("Name 2").fill("Bilal");
  await page.getByRole("button", { name: "Open the case" }).click();
  // First compile of the case room in dev can be slow.
  await expect(page).toHaveURL(/\/play\/case$/, { timeout: 30_000 });
  return name;
}

async function answerCheck(page: Page) {
  await expect(page.getByText("Question 3 of 3")).toBeVisible({ timeout: 15_000 });
  for (const q of await page.getByRole("listitem").filter({ has: page.getByText(/Question \d of 3/) }).all()) {
    await q.getByRole("group").first().locator("label").nth(1).click();
    await q.getByRole("group").last().locator("label").nth(1).click();
  }
  await page.getByRole("button", { name: "Done" }).click();
}

test("join screen validates and explains bad codes", async ({ page }) => {
  await page.goto("/play");
  await expect(page.getByRole("heading", { level: 1, name: "Open the case" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open the case" })).toBeDisabled();
  await page.getByRole("textbox", { name: "Class code" }).fill("zzzz22");
  await page.getByLabel("Team name").fill(teamName());
  await page.getByLabel("Name 1").fill("Ayesha");
  await page.getByRole("button", { name: "Open the case" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "could not find that class code" })).toBeVisible({ timeout: 15_000 });
});

test("the case room refuses a device with no team", async ({ page }) => {
  await page.goto("/play/case");
  await expect(page).toHaveURL(/\/play$/, { timeout: 30_000 });
});

test("full case: warm up → question → gate → wrong accusation → right accusation → last check → debrief", async ({ page }) => {
  test.setTimeout(120_000);
  await join(page);

  // Warm up check
  await expect(page.getByRole("heading", { name: "Warm up" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Done" })).toBeDisabled();
  await answerCheck(page);

  // Briefing
  await expect(page.getByRole("heading", { level: 1, name: "The Dying Garden" })).toBeVisible();
  await expect(page.getByText(/Your rejoin code is [A-Z2-9]{6}/)).toBeVisible();
  await page.getByRole("button", { name: "Start investigating" }).click();

  // Ask the neighbour a starter question
  await page.getByRole("button", { name: /Kamran · The neighbour/ }).click();
  await expect(page.getByRole("heading", { name: "Kamran" })).toBeFocused();
  await page.getByLabel("Your question").fill("Why did you cover the pots?");
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(page.getByRole("list", { name: "Conversation with Kamran" }).getByRole("listitem")).toHaveCount(2);
  await expect(page.getByText("11 questions left").first()).toBeVisible();
  await page.getByRole("button", { name: /Back/ }).click();

  // Open the key clue behind its concept gate
  await page.getByRole("tab", { name: "Clues" }).click();
  await expect(page.getByText("Only the covered plants turned yellow.")).toHaveCount(0);
  await page.getByRole("button", { name: "Open this clue" }).first().click();
  await page.getByLabel("Your answer").fill("sunlight");
  await page.getByRole("button", { name: "Check my answer" }).click();
  await expect(page.getByText("Almost there")).toBeVisible();
  await page.getByLabel("Your answer").fill("Plants use sunlight to make their own food");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "Clue opened" })).toBeVisible();
  await expect(page.getByText("Only the covered plants turned yellow.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Back to clues/ }).click();

  // A hint
  await page.getByRole("button", { name: "Get a hint" }).click();
  await expect(page.getByText("Hint 1")).toBeVisible();

  // Wrong accusation first
  await page.getByRole("button", { name: "Make your accusation" }).click();
  await expect(page.getByRole("heading", { name: "Ayesha, who did it?" })).toBeVisible();
  await page.getByText("The gardener").click();
  await page.getByRole("button", { name: "Lock in my vote" }).click();
  await expect(page.getByRole("heading", { name: "Bilal, who did it?" })).toBeVisible();
  await page.getByText("The son").click();
  await page.getByRole("button", { name: "Lock in my vote" }).click();
  await expect(page.getByRole("heading", { name: "Make your accusation" })).toBeVisible();
  await page.getByText("The gardener").click();
  await page.getByText("Every pot got the same water each morning.").click();
  await page.getByLabel("Which science idea?").fill("Water");
  await page.getByLabel("Explain in your own words").fill("He gave the plants too much water.");
  await page.getByRole("button", { name: "Review accusation" }).click();
  await page.getByRole("button", { name: "Accuse Bilal" }).click();
  await expect(page.getByRole("heading", { name: "Bilal told the truth." })).toBeVisible();
  await expect(page.getByText("Not quite", { exact: true })).toHaveCSS("opacity", "1", { timeout: 3000 });
  await page.getByRole("button", { name: /Back to the case/ }).click();
  await expect(page.getByText("Last accusation. Look again before you accuse.")).toBeVisible();

  // Right accusation, with reasoning
  await page.getByRole("button", { name: "Make your accusation" }).click();
  for (let i = 0; i < 2; i++) {
    await page.getByText("The neighbour").click();
    await page.getByRole("button", { name: "Lock in my vote" }).click();
  }
  await page.getByText("The neighbour").click();
  await page.getByText("Only the covered plants turned yellow.").click();
  await page.getByLabel("Which science idea?").fill("Photosynthesis");
  await page
    .getByLabel("Explain in your own words")
    .fill("Only the covered plants turned yellow because the sheet blocked sunlight, and plants make their food using light.");
  await page.getByRole("button", { name: "Review accusation" }).click();
  await expect(page.getByText("This is your last accusation.")).toBeVisible();
  await page.getByRole("button", { name: "Accuse Kamran" }).click();
  await expect(page.getByRole("heading", { name: "You caught the misconception." })).toBeVisible();
  await expect(page.getByText("6 of 6", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /Next: a quick check/ }).click();

  // Last check, then the debrief
  await expect(page.getByRole("heading", { name: "Last check" })).toBeVisible();
  await answerCheck(page);
  await expect(page.getByRole("heading", { name: "The full story" })).toBeVisible();
  await expect(page.getByText("“Plants get food from soil. The sheet did nothing.”")).toBeVisible();
  await expect(page.getByText("Misconception caught", { exact: true })).toBeVisible();

  // Reload keeps the team on the debrief (state comes from the event log)
  await page.reload();
  await expect(page.getByRole("heading", { name: "The full story" })).toBeVisible();

  // Leaving clears the device
  await page.getByRole("button", { name: "Leave this case" }).click();
  await expect(page).toHaveURL(/\/play$/, { timeout: 30_000 });
});

test("confronting the culprit with the key clue and the science breaks the story", async ({ page }) => {
  test.setTimeout(120_000);
  await join(page);
  await answerCheck(page);
  await page.getByRole("button", { name: "Start investigating" }).click();

  // Open the key clue, then go straight to a suspect from the gate screen.
  await page.getByRole("tab", { name: "Clues" }).click();
  await page.getByRole("button", { name: "Open this clue" }).first().click();
  await page.getByLabel("Your answer").fill("Plants use sunlight to make their own food");
  await page.getByRole("button", { name: "Check my answer" }).click();
  await expect(page.getByRole("heading", { name: "Clue opened" })).toBeVisible();
  await page.getByRole("button", { name: "Show Kamran" }).click();

  // The evidence button writes the question from the clue and the team's own answer.
  await expect(page.getByRole("heading", { name: "Kamran" })).toBeFocused();
  await page.getByRole("button", { name: /Show clue \d+ and your science/ }).click();
  await expect(page.getByLabel("Your question")).toHaveValue(/Only the covered plants turned yellow\..*sunlight.*How do you explain that\?/);
  await page.getByRole("button", { name: "Ask", exact: true }).click();

  await expect(page.getByText("Story broke").first()).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Make your accusation" }).click();
  await expect(page.getByRole("heading", { name: "Ayesha, who did it?" })).toBeVisible();
});

test("a second device rejoins with the resume code and lands on the same state", async ({ page, browser, baseURL }) => {
  test.setTimeout(90_000);
  await join(page);
  await answerCheck(page);
  const code = (await page.getByText(/Your rejoin code is/).textContent())!.match(/([A-HJ-NP-Z2-9]{6})/)![1];

  // A second phone: a fresh context with no cookie.
  const ctx = await browser.newContext({ baseURL, viewport: { width: 360, height: 640 }, reducedMotion: "reduce" });
  const other = await ctx.newPage();
  await other.goto("/play");
  await other.getByRole("button", { name: "Already started? Rejoin your team" }).click();
  await other.getByLabel("Rejoin code").fill(code.toLowerCase());
  await other.getByRole("button", { name: "Rejoin" }).click();
  await expect(other).toHaveURL(/\/play\/case$/, { timeout: 30_000 });
  await expect(other.getByRole("heading", { level: 1, name: "The Dying Garden" })).toBeVisible();
  await ctx.close();
});

test("personal info in a question is blocked with a friendly message and costs no question", async ({ page }) => {
  test.setTimeout(90_000);
  await join(page);
  await answerCheck(page);
  await page.getByRole("button", { name: "Start investigating" }).click();
  await page.getByRole("button", { name: /Bilal · The gardener/ }).click();
  await page.getByLabel("Your question").fill("call me on 0300 1234567");
  await page.getByRole("button", { name: "Ask", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Keep it about the case." })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("12 questions left").first()).toBeVisible();
  await expect(page.getByText("0300 1234567")).toHaveCount(0);
});

test("no horizontal scroll on play screens", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/play");
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);
  await join(page);
  expect(await overflow()).toBeLessThanOrEqual(0);
  await answerCheck(page);
  await page.getByRole("button", { name: "Start investigating" }).click();
  expect(await overflow()).toBeLessThanOrEqual(0);
});
