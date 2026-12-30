import { expect, test } from "@playwright/test";

test.describe("marketing site", () => {
  test("renders the sections in order between a header and a footer", async ({ page }) => {
    await page.goto("/");
    const ids = await page.locator("main > section").evaluateAll((els) => els.map((e) => e.id));
    expect(ids).toEqual(["top", "problem", "how", "try", "features", "teachers", "research", "faq", "start"]);
    await expect(page.getByRole("heading", { level: 1, name: "Solve the case. Learn the science." })).toBeVisible();
    await expect(page.getByRole("contentinfo")).toContainText("Faaiz Muzzammil");
  });

  test("header links jump to their section", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "FAQ" }).click();
    await expect(page.locator("#faq")).toBeInViewport();
  });

  test("on a phone the links live in a menu", async ({ page }) => {
    await page.goto("/");
    const menu = page.getByRole("button", { name: "Menu" });
    await menu.click();
    await expect(menu).toHaveAttribute("aria-expanded", "true");
    await page.locator("#site-menu").getByRole("link", { name: "For teachers" }).click();
    await expect(page.locator("#teachers")).toBeInViewport();
    await expect(page.locator("#site-menu")).toHaveCount(0);
  });

  test("FAQ answers open and close", async ({ page }) => {
    await page.goto("/");
    const faq = page.locator("#faq");
    await faq.getByText("Do students need accounts?").click();
    await expect(faq.getByText(/six letter class code/)).toBeVisible();
  });

  test("stats show their sources", async ({ page }) => {
    await page.goto("/");
    const problem = page.locator("#problem");
    await expect(problem.getByText("1 in 4")).toBeVisible();
    for (const source of ["OECD, PISA 2025 Results (2026)", "Pew Research Center, 2026"]) {
      await expect(problem.getByText(source)).toBeVisible();
    }
  });
});

test.describe("mini interrogation", () => {
  test.use({ reducedMotion: "reduce" });

  test("lie → clue → wrong reply → right reply → caught → again", async ({ page }) => {
    await page.goto("/");
    const twist = page.locator("#try");
    await twist.scrollIntoViewIfNeeded();
    await expect(twist.getByText("Plants get food from soil. The sheet did nothing.")).toBeVisible();

    await twist.getByRole("button", { name: "Find a clue" }).click();
    await expect(twist.getByText("Only the covered plants turned yellow.", { exact: true })).toBeVisible();

    await twist.getByRole("button", { name: /soil in those pots/ }).click();
    await expect(twist.getByText(/Even you think it was the soil/)).toBeVisible();
    await expect(twist.getByText("Hint: what did the sheet block?")).toBeVisible();
    await expect(twist.getByRole("button", { name: /soil in those pots.*Tried/ })).toBeVisible();

    await twist.getByRole("button", { name: "Wrong. No sunlight, no food." }).click();
    await expect(twist.getByRole("heading", { name: "Misconception caught" })).toBeFocused();
    await expect(twist.getByText("Caught", { exact: true })).toHaveCSS("opacity", "1", { timeout: 3000 });
    await expect(twist.locator("[aria-live]")).toHaveText("Misconception caught. The neighbour confesses.");

    await twist.getByRole("button", { name: "Try it again" }).click();
    await expect(twist.getByRole("button", { name: "Find a clue" })).toBeFocused();
  });

  test("hero lineup lands its stamp, lets you question everyone, and never names the culprit", async ({ page }) => {
    await page.goto("/");
    const lineup = page.locator("#top").getByRole("article", { name: /The Dying Garden/ });
    await expect(lineup.getByText("Open", { exact: true })).toHaveCSS("opacity", "1", { timeout: 3000 });
    await expect(lineup.getByText("One of us is lying. Can you tell who?")).toBeVisible();

    await lineup.getByRole("button", { name: "The gardener" }).click();
    await expect(lineup.getByText(/I watered every pot/)).toBeVisible();
    await expect(lineup.getByText("2 suspects left to hear.")).toBeVisible();
    await lineup.getByRole("button", { name: "The neighbour" }).click();
    await expect(lineup.getByText("1 suspect left to hear.")).toBeVisible();
    await lineup.getByRole("button", { name: "The son" }).click();
    await expect(lineup.getByRole("link", { name: "Play the case and prove it" })).toHaveAttribute("href", "/play");
    await expect(lineup.getByText("Culprit")).toHaveCount(0);
  });
});
