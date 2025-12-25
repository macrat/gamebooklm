import { describe, expect, it } from "vitest";
import { DEFAULT_DB_PATH, resolveDbPath } from "@/lib/db/index";

describe("resolveDbPath", () => {
  it("環境変数が空文字のときは既定のDBパスに戻す", () => {
    // 手動設定の失敗を想定し、空文字は安全な既定値に戻ることを保証する。
    process.env.GAMEBOOKLM_DB_PATH = "   ";
    expect(resolveDbPath()).toBe(DEFAULT_DB_PATH);
  });

  it("環境変数が指定されているときはその値を使う", () => {
    // 別環境のDBを使いたい運用を想定して、明示値を優先する。
    process.env.GAMEBOOKLM_DB_PATH = "/tmp/custom-gamebooklm.sqlite";
    expect(resolveDbPath()).toBe("/tmp/custom-gamebooklm.sqlite");
  });
});
