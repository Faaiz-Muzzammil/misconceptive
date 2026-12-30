import { expect, test } from "@playwright/test";

test("home shows the wordmark and tagline", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Misconceptive home" }).first()).toBeVisible();
  await expect(page.getByRole("heading", { level: 1, name: "Solve the case. Learn the science." })).toBeVisible();
});

test("token page renders; dark is the default and light sticks once picked", async ({ page }) => {
  await page.goto("/dev/tokens");
  await expect(page.getByRole("heading", { name: "Palette" })).toBeVisible();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.getByRole("radio", { name: "Light" }).click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await page.getByRole("radio", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
});

test("seed page shows three valid cases", async ({ page }) => {
  await page.goto("/dev/seed");
  for (const title of ["The Dying Garden", "The Shawl and the Ice", "The Rooftop Drop"]) {
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
  }
  await expect(page.getByText("Valid", { exact: true })).toHaveCount(3);
});

test("no horizontal scroll at 360px", async ({ page }) => {
  test.setTimeout(120_000); // first dev compile of each route is slow
  for (const path of ["/", "/play", "/teacher", "/dev/tokens", "/dev/seed"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
