import { test, expect } from "@playwright/test";
import { readE2EEnv } from "./e2e-env";

test("manage world entities and relations", async ({ page }) => {
  const { baseURL } = readE2EEnv();
  await page.goto(`${baseURL}/`);

  await page.getByRole("button", { name: "新規セッション" }).click();
  await page.getByPlaceholder("例: 霧の都アーカイブ").fill("World E2E");
  await page.getByRole("button", { name: "作成する" }).click();

  await expect(page).toHaveURL(/\/session\//);

  await page.getByRole("button", { name: "ワールド" }).click();

  await page.getByPlaceholder("Entity名").fill("城");
  await page.getByPlaceholder("観察内容 (複数行)").fill("石造り\n堅牢");
  await page.getByRole("button", { name: "Entity追加" }).click();

  await expect(page.getByRole("button", { name: "城" })).toBeVisible();

  await page.getByPlaceholder("Entity名").fill("騎士");
  await page.getByRole("button", { name: "Entity追加" }).click();

  await page.getByText("Relation追加").scrollIntoViewIfNeeded();
  await page.getByRole("combobox", { name: "From" }).selectOption({ label: "城" });
  await page.getByRole("combobox", { name: "To" }).selectOption({ label: "騎士" });
  await page.getByPlaceholder("関係性").fill("守る");
  await page.getByRole("button", { name: "Relation追加" }).click();

  await expect(page.getByText("城 → 騎士: 守る")).toBeVisible();
});
