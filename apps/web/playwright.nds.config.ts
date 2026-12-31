import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:3100";

export default defineConfig({
  testDir: ".",
  testMatch: ["**/nds-tests/*.spec.ts", "**/e2e/leave-dates.spec.ts"],
  outputDir: "./test-results/nds",
  use: { baseURL, ...devices["Desktop Chrome"], trace: "retain-on-failure" },
  webServer: {
    command: "node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3100",
    url: baseURL + "/nds-playground",
    reuseExistingServer: true,
  },
});
