import { describe, expect, it } from "vitest";

describe("test environment baseline", () => {
  it("forces mock provider for unit tests", () => {
    // 外部APIに依存しないテスト実行であることを明示的に確認する。
    expect(process.env.LLM_PROVIDER).toBe("mock");
  });

  it("sets mock model for unit tests", () => {
    // 必須モデルがテスト環境で常に確保されることを確認する。
    expect(process.env.LLM_MODEL).toBe("mock");
  });

  it("clears real API keys by default", () => {
    // 端末の環境変数に影響されず、再現性が保たれることを確認する。
    expect(process.env.XAI_API_KEY).toBeUndefined();
    expect(process.env.OPENAI_API_KEY).toBeUndefined();
  });
});
