import { expect, type Page, test } from "@playwright/test";

test.use({ reducedMotion: "reduce" });

/** Links, buttons and fields smaller than a 44px thumb target. A checkbox counts with its label. */
const smallTargets = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("a, button, input, select, textarea, summary")]
      .filter((el) => el.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !el.closest(".sr-only, nextjs-portal"))
      .map((el) => {
        const label = el.matches("input[type=radio], input[type=checkbox]") ? (el as HTMLInputElement).labels?.[0] : null;
        const { width, height } = (label ?? el).getBoundingClientRect();
        return { name: (el.getAttribute("aria-label") ?? el.textContent ?? "").trim() || el.id, width, height };
      })
      .filter((b) => b.width > 1 && (b.width < 43.5 || b.height < 43.5)),
  );

for (const path of ["/", "/play", "/teacher", "/teacher/run", "/teacher/cases", "/teacher/insights"]) {
  test(`${path} fits a 320px phone with thumb sized targets`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible({ timeout: 30_000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    expect(await smallTargets(page)).toEqual([]);
  });
}

test("the site menu can be scrolled to its last link on a phone held sideways", async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.goto("/");
  await page.getByRole("button", { name: "Menu" }).click();
  const last = page.locator("#site-menu").getByRole("link", { name: "Teacher desk" });
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport({ ratio: 1 });
});

test("the teacher tabs show the current page on a narrow phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/teacher/run");
  await expect(page.getByRole("navigation").getByRole("link", { name: "Run a case" })).toBeInViewport({ ratio: 1, timeout: 30_000 });
});
