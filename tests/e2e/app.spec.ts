import { test, expect } from "@playwright/test";
import fs from "fs";
import { readE2EEnv } from "./e2e-env";

const { baseURL, dbPath } = readE2EEnv();

test.beforeAll(() => {
  if (fs.existsSync(dbPath)) {
    fs.rmSync(dbPath);
  }
});

test("create session and play a turn", async ({ page }) => {
  await page.goto(`${baseURL}/`);

  await page.getByRole("button", { name: "新規セッション" }).click();
  await page.getByPlaceholder("例: 霧の都アーカイブ").fill("E2E Session");
  await page.getByPlaceholder("世界観や主人公名など").fill("プレイヤー名: ルナ");
  await page.getByRole("button", { name: "作成する" }).click();

  await expect(page).toHaveURL(/\/session\//);

  const narratorLabels = page.getByText("Narrator");
  const initialNarratorCount = await narratorLabels.count();

  await page.getByPlaceholder("行動や質問を入力").fill("周囲を見渡す");
  await page.getByRole("button", { name: "送信" }).click();

  const statusBar = page.getByTestId("agent-status");
  await expect(statusBar).toBeVisible({ timeout: 10_000 });
  await expect(statusBar).toContainText("完了", { timeout: 10_000 });

  await expect(narratorLabels).toHaveCount(initialNarratorCount + 1, {
    timeout: 10_000,
  });
});
