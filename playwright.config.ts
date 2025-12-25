import { defineConfig } from "@playwright/test";

const e2ePort = 3100;
const e2eDbPath = `data/test-e2e-${process.pid}.sqlite`;

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 30_000,
  expect: {
    timeout: 10_000,
  },
  use: {
    baseURL: `http://localhost:${e2ePort}`,
    headless: true,
    viewport: { width: 1280, height: 720 },
  },
  webServer: {
    command: "npm run dev",
    port: e2ePort,
    reuseExistingServer: false,
    env: {
      PORT: String(e2ePort),
      LLM_MODE: "mock",
      RPG_LM_DB_PATH: e2eDbPath,
    },
  },
});
