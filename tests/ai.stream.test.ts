import { describe, expect, it } from "vitest";
import { streamGenerateWithModel } from "@/lib/ai/client";

describe("LLM stream mock", () => {
  it("returns deterministic chunks in order and completes", async () => {
    const chunks: string[] = [];

    // モック時は決定論的なチャンク列を返し、最後まで読み切れることを検証する。
    for await (const chunk of streamGenerateWithModel({
      system: "system",
      messages: [],
    })) {
      chunks.push(chunk);
    }

    expect(chunks).toEqual(["(mock", " response", ")"]);
  });
});
