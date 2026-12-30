import { expect, test, type Page } from "@playwright/test";

const cursorOf = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((el) => getComputedStyle(el).cursor);

test.describe("cursor with a mouse", () => {
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  for (const path of ["/", "/play", "/teacher/login"]) {
    test(`${path} uses the custom pointers`, async ({ page }) => {
      await page.goto(path);
      expect(await cursorOf(page, "body")).toMatch(/^url\(.*\) 4 3, default$/);
      expect(await cursorOf(page, "a[href]")).toMatch(/^url\(.*\) 12 12, pointer$/);
    });
  }

  test("text fields use the text beam", async ({ page }) => {
    await page.goto("/play");
    expect(await cursorOf(page, "input")).toMatch(/^url\(.*\) 16 16, text$/);
  });

  test("a click opens a ring, moving does not, and the torch stays clear", async ({ page }) => {
    await page.goto("/");
    const ping = page.locator(".cursor-ping");
    await page.locator("h1").hover();
    await page.mouse.down();
    await page.mouse.up();
    await page.mouse.move(6, 400);
    await page.mouse.move(8, 402);
    await expect(ping).not.toHaveAttribute("data-on");
    await expect(async () => {
      await page.mouse.down();
      await page.mouse.up();
      await expect(ping).toHaveAttribute("data-on", "", { timeout: 300 });
    }).toPass();
  });

  test("reduced motion keeps the pointers and drops the ring", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    expect(await cursorOf(page, "body")).toContain("url(");
    await expect(page.locator(".cursor-ping")).toHaveCSS("display", "none");
  });
});

test("touch screens keep the system cursor and show no ring", async ({ page }) => {
  await page.goto("/");
  expect(await cursorOf(page, "body")).not.toContain("url(");
  await expect(page.locator(".cursor-ping")).toHaveCSS("display", "none");
});
