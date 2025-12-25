import { defineConfig } from "@playwright/test";
import { e2eDbPath } from "./tests/e2e/e2e-db";

const fallbackPort = Math.floor(20000 + Math.random() * 10000);
const e2ePort = Number(process.env.E2E_PORT ?? fallbackPort);

export default defineConfig({
  testDir: "./tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  globalTeardown: "./tests/e2e/global-teardown.ts",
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
