import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { assertLlmEnvironment } from "@/lib/ai/env";

const ENV_KEYS = [
  "LLM_PROVIDER",
  "GROK_API_KEY",
  "OPENAI_API_KEY",
  "OLLAMA_BASE_URL",
  "OLLAMA_API_KEY",
  "LLM_MODEL",
  "OPENAI_BASE_URL",
  "GROK_BASE_URL",
] as const;

const savedEnv: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>> = {};

beforeEach(() => {
  for (const key of ENV_KEYS) {
    savedEnv[key] = process.env[key];
  }
});

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = savedEnv[key];
    }
  }
});

describe("assertLlmEnvironment", () => {
  it("throws when GROK_API_KEY is missing for xAI", () => {
    process.env.LLM_PROVIDER = "xai";
    delete process.env.GROK_API_KEY;

    // 起動時に不足キーを検知し、実行時エラーを防ぐため例外を期待する。
    expect(() => assertLlmEnvironment()).toThrow(/GROK_API_KEY/);
  });

  it("throws when OPENAI_API_KEY is missing for OpenAI", () => {
    process.env.LLM_PROVIDER = "openai";
    delete process.env.OPENAI_API_KEY;

    // OpenAI利用時はAPIキーが必須であることを明確に示す。
    expect(() => assertLlmEnvironment()).toThrow(/OPENAI_API_KEY/);
  });

  it("does not throw for mock provider", () => {
    process.env.LLM_PROVIDER = "mock";

    // テスト用途のモックでは外部依存がないためエラーにしない。
    expect(() => assertLlmEnvironment()).not.toThrow();
  });
});
