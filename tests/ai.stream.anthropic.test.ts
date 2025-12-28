import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const streamTextMock = vi.fn(() => {
  throw new Error("streamText called");
});

const generateTextMock = vi.fn(async () => ({
  text: "anthropic response",
  toolCalls: [],
}));

vi.mock("ai", () => ({
  generateText: generateTextMock,
  streamText: streamTextMock,
}));

vi.mock("@ai-sdk/anthropic", () => ({
  createAnthropic: () => ({
    chat: () => ({}),
  }),
}));

describe("Anthropic streaming fallback", () => {
  const savedEnv: Record<string, string | undefined> = {};

  beforeEach(() => {
    savedEnv.LLM_PROVIDER = process.env.LLM_PROVIDER;
    savedEnv.LLM_MODEL = process.env.LLM_MODEL;
    savedEnv.ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
    process.env.LLM_PROVIDER = "anthropic";
    process.env.LLM_MODEL = "claude-test";
    process.env.ANTHROPIC_API_KEY = "test-key";
  });

  afterEach(() => {
    process.env.LLM_PROVIDER = savedEnv.LLM_PROVIDER;
    process.env.LLM_MODEL = savedEnv.LLM_MODEL;
    process.env.ANTHROPIC_API_KEY = savedEnv.ANTHROPIC_API_KEY;
    vi.clearAllMocks();
  });

  it("streams a single chunk via non-streaming path", async () => {
    const { streamGenerateWithModel } = await import("@/lib/ai/client");
    const chunks: string[] = [];

    // Anthropic利用時は非ストリーミング経路へフォールバックし、エラーを回避する。
    for await (const chunk of streamGenerateWithModel({
      system: "system",
      messages: [],
    })) {
      chunks.push(chunk);
    }

    expect(chunks).toEqual(["anthropic response"]);
    expect(streamTextMock).not.toHaveBeenCalled();
    expect(generateTextMock).toHaveBeenCalled();
  });
});
