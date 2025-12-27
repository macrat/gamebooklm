import { describe, expect, it } from "vitest";
import { generateWithModel } from "@/lib/ai/client";

describe("generateWithModel", () => {
  it("returns mock response when using mock provider", async () => {
    // テスト時のモックプロバイダでは外部APIに触れず、決定論的な応答を返す。
    const result = await generateWithModel({
      system: "system",
      messages: [],
    });

    expect(result.text).toBe("(mock response)");
    expect(result.toolCalls).toEqual([]);
    expect(result.error).toBeUndefined();
  });
});
