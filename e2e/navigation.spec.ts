import { expect, type Page, test } from "@playwright/test";

test.use({ reducedMotion: "reduce" });

const back = (page: Page) => page.getByRole("group", { name: "Page history" }).getByRole("button", { name: /back/i });
const forward = (page: Page) => page.getByRole("group", { name: "Page history" }).getByRole("button", { name: /forward/i });

for (const path of ["/play", "/teacher", "/teacher/cases", "/teacher/cases/new", "/teacher/run", "/teacher/insights", "/no/such/page"]) {
  test(`the logo on ${path} opens the landing page`, async ({ page }) => {
    await page.goto(path);
    await page.getByRole("link", { name: "Misconceptive home" }).first().click();
    await expect(page).toHaveURL(/:\d+\/$/, { timeout: 30_000 });
  });
}

test("the landing page has no Back and Forward, even with pages to go back to", async ({ page }) => {
  await page.goto("/play");
  await expect(back(page)).toBeVisible();
  await page.getByRole("link", { name: "Misconceptive home" }).first().click();
  await expect(page).toHaveURL(/:\d+\/$/, { timeout: 30_000 });
  const history = page.getByRole("group", { name: "Page history" });
  await page.locator("[aria-controls=site-menu]").click();
  await expect(page.locator("#site-menu")).toBeVisible();
  await expect(history).toHaveCount(0);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator("#site-menu")).toHaveCount(0);
  await expect(history).toHaveCount(0);
});

test("Back and Forward walk through the teacher desk and the case builder", async ({ page }) => {
  await page.goto("/teacher");
  await expect(forward(page)).toBeDisabled();
  await page.getByRole("navigation").getByRole("link", { name: "Cases" }).click();
  await expect(page).toHaveURL(/\/teacher\/cases$/, { timeout: 30_000 });
  await back(page).click();
  await expect(page).toHaveURL(/\/teacher$/);
  await forward(page).click();
  await expect(page).toHaveURL(/\/teacher\/cases$/);

  // Inside the builder, Back returns to the topics before it leaves the page.
  await page.goto("/teacher/cases/new");
  await page.locator("fieldset button").first().click();
  await expect(page.locator("input[name=misconception]").first()).toBeVisible();
  await back(page).click();
  await expect(page.locator("input[name=misconception]")).toHaveCount(0);
  await expect(page.locator("fieldset button").first()).toBeVisible();
  await forward(page).click();
  await expect(page.locator("input[name=misconception]").first()).toBeVisible();
});

test("a page opened from a link goes back to its parent page", async ({ page }) => {
  await page.goto("/teacher/cases/new");
  await back(page).click();
  await expect(page).toHaveURL(/\/teacher\/cases$/, { timeout: 30_000 });
});

test("Back and Forward step through the case before leaving it", async ({ page }) => {
  await page.goto("/play");
  await page.getByRole("button", { name: /rejoin/i }).click();
  await expect(page.getByLabel("Class code", { exact: true })).toHaveCount(0);
  await back(page).click();

  await page.getByRole("textbox", { name: "Class code" }).fill("GARDEN");
  await page.getByLabel("Team name").fill(`Nav ${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`);
  await page.getByLabel("Name 1").fill("Ayesha");
  await page.getByRole("button", { name: "Open the case" }).click();
  await expect(page.getByText("Question 3 of 3")).toBeVisible({ timeout: 30_000 });
  for (const q of await page.getByRole("listitem").filter({ has: page.getByText(/Question \d of 3/) }).all()) {
    await q.getByRole("group").first().locator("label").nth(1).click();
    await q.getByRole("group").last().locator("label").nth(1).click();
  }
  await page.getByRole("button", { name: "Done" }).click();
  await page.getByRole("button", { name: "Start investigating" }).click();

  await page.getByRole("button", { name: /Kamran · The neighbour/ }).click();
  await expect(page.getByRole("heading", { name: "Kamran" })).toBeFocused();
  await back(page).click();
  await expect(page.getByRole("tab", { name: "Clues" })).toBeVisible();
  await forward(page).click();
  await expect(page.getByRole("heading", { name: "Kamran" })).toBeVisible();
  await back(page).click();

  // The logo leaves the case; Play brings the team straight back in.
  await page.getByRole("link", { name: "Misconceptive home" }).click();
  await expect(page).toHaveURL(/:\d+\/$/, { timeout: 30_000 });
  await page.goto("/play");
  await expect(page).toHaveURL(/\/play\/case$/, { timeout: 30_000 });
});
