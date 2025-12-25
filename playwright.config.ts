import { defineConfig } from "@playwright/test";
import fs from "fs";
import path from "path";
import { e2eDbPath } from "./tests/e2e/e2e-db";

const devLockPath = path.join(process.cwd(), ".next", "dev", "lock");
const hasDevLock = fs.existsSync(devLockPath);
const fallbackPort = Math.floor(20000 + Math.random() * 10000);
const defaultDevPort = Number(process.env.PORT ?? 3000);
const e2ePort = hasDevLock
  ? defaultDevPort
  : Number(process.env.E2E_PORT ?? fallbackPort);
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${e2ePort}`;

export default defineConfig({
  testDir: "./tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  globalTeardown: "./tests/e2e/global-teardown.ts",
  timeout: 30_000,
  expect: {
    timeout: 10_000,
  },
  use: {
    baseURL,
    headless: true,
    viewport: { width: 1280, height: 720 },
  },
  webServer: {
    command: "npm run dev",
    port: e2ePort,
    reuseExistingServer: hasDevLock,
    env: {
      PORT: String(e2ePort),
      LLM_MODE: "mock",
      RPG_LM_DB_PATH: e2eDbPath,
    },
  },
});
