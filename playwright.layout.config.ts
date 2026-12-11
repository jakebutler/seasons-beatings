import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3101";

export default defineConfig({
  testDir: "e2e",
  testMatch: "layout.spec.ts",
  workers: 1,
  reporter: "list",
  use: { baseURL, browserName: "chromium" },
  webServer: {
    command: "pnpm exec next dev --hostname 127.0.0.1 --port 3101",
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      E2E_FIXTURES: "1",
      NEXT_PUBLIC_CONVEX_URL: "https://placeholder.convex.cloud",
    },
  },
});
