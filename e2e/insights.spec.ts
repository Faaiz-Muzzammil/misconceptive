import { expect, test } from "@playwright/test";

test.use({ reducedMotion: "reduce" });

const noSideScroll = () => document.documentElement.scrollWidth <= document.documentElement.clientWidth;

test("insights: what to teach next, the evidence, filters, then one class and a report", async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto("/teacher");
  await page.getByRole("navigation").getByRole("link", { name: "Insights" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "What your students believe" })).toBeVisible({ timeout: 30_000 });
  for (const name of ["Your next lesson", "Students to help first", "Every wrong idea, most common first", "Class by class", "Session by session"]) {
    await expect(page.getByRole("heading", { level: 2, name })).toBeVisible();
  }
  // Names, with the student's own pick and reason.
  const students = page.getByRole("region", { name: "Students to help first" });
  await expect(students.getByRole("heading", { level: 3, name: "Iqra" })).toBeVisible();
  await expect(students.getByText("0 of 2 own picks right").first()).toBeVisible();

  // Teaching notes sit under each idea, and the raw numbers open on request.
  await page.getByText("How to teach this: Plants get their food from the soil.").click();
  await expect(page.getByText("The Dying Garden", { exact: true }).first()).toBeVisible();
  await page.getByText("See the numbers behind the plan").click();
  for (const name of ["How far teams get", "Where reasoning is weak"]) await expect(page.getByRole("heading", { level: 2, name })).toBeVisible();
  expect(await page.evaluate(noSideScroll)).toBe(true);

  // Filters live in the URL.
  await page.getByLabel("Topic").selectOption({ label: "Heat transfer and insulation" });
  await page.getByRole("button", { name: "Show", exact: true }).click();
  await expect(page).toHaveURL(/topic=heat_transfer/);
  await expect(page.getByText("“Fertiliser is food for plants.”")).toHaveCount(0);
  await page.getByRole("link", { name: "Clear choices" }).click();
  await expect(page).toHaveURL(/\/teacher\/insights$/);

  // One class, then one of its sessions.
  await page.getByRole("link", { name: "Class · Grade 7", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Class · Grade 7" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("heading", { level: 2, name: "Class by class" })).toHaveCount(0);
  expect(await page.evaluate(noSideScroll)).toBe(true);
  await page.getByRole("link", { name: /teams caught it\. Open the report\./ }).first().click();
  await expect(page.getByRole("heading", { name: "Who caught which idea" })).toBeVisible({ timeout: 30_000 });
});

test("insights: the last step of the plan opens the case builder on that idea", async ({ page }) => {
  await page.goto("/teacher/insights");
  await page.getByRole("region", { name: "Your next lesson" }).getByRole("link", { name: "Write a case on this idea" }).click();
  await expect(page).toHaveURL(/cases\/new\?idea=photo_fertiliser_is_food/, { timeout: 30_000 });
  await expect(page.getByRole("radio", { name: /Fertiliser is food for plants/ })).toBeChecked({ timeout: 30_000 });
});

test("insights: a class that is not theirs is not found", async ({ page }) => {
  await page.goto("/teacher/classes/00000000-0000-4000-b000-0000000000ff");
  await expect(page.getByText(/could not be found|404/i).first()).toBeVisible({ timeout: 30_000 });
});
