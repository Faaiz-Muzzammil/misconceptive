import { defineConfig, devices } from "@playwright/test";

/**
 * End to end tests run in LOCAL_MODE on a 360×640 phone viewport, the
 * baseline student device (brief section 12).
 */
const PORT = 3100;
/**
 * E2E_PROD=1 runs against a production build (`npm run test:e2e:prod` builds
 * first). Steadier than the dev server: no compiles on first use, and no
 * rebuilds when another dev server writes to the project.
 */
const PROD = process.env.E2E_PROD === "1";

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/warmup.ts",
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  // The dev server compiles routes on first use and serves every worker.
  expect: { timeout: 10_000 },
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "mobile",
      use: { ...devices["Pixel 5"], viewport: { width: 360, height: 640 } },
    },
  ],
  webServer: {
    command: PROD ? `npx next start --port ${PORT}` : `npx next dev --turbopack --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    env: { LOCAL_MODE: "true", TEST_FIXTURES: "true", NEXT_DIST_DIR: ".next-e2e" },
    timeout: 180_000,
  },
});
