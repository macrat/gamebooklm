import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { assertLlmEnvironment } from "@/lib/ai/env";

const ENV_KEYS = [
  "LLM_PROVIDER",
  "XAI_API_KEY",
  "ANTHROPIC_API_KEY",
  "GOOGLE_GENERATIVE_AI_API_KEY",
  "OPENAI_API_KEY",
  "OLLAMA_BASE_URL",
  "OLLAMA_API_KEY",
  "LLM_MODEL",
  "OPENAI_BASE_URL",
  "XAI_BASE_URL",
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
  it("throws when LLM_PROVIDER is missing", () => {
    delete process.env.LLM_PROVIDER;
    process.env.LLM_MODEL = "grok-beta";

    // 必須のプロバイダ指定が欠落している場合は起動を止める。
    expect(() => assertLlmEnvironment()).toThrow(/LLM_PROVIDER is required/);
  });

  it("throws when LLM_MODEL is missing", () => {
    process.env.LLM_PROVIDER = "xai";
    delete process.env.LLM_MODEL;

    // 必須のモデル指定が無い場合は起動前に検知する。
    expect(() => assertLlmEnvironment()).toThrow(/LLM_MODEL is required/);
  });

  it("throws when XAI_API_KEY is missing for xAI", () => {
    process.env.LLM_PROVIDER = "xai";
    process.env.LLM_MODEL = "grok-beta";
    delete process.env.XAI_API_KEY;

    // 起動時に不足キーを検知し、実行時エラーを防ぐため例外を期待する。
    expect(() => assertLlmEnvironment()).toThrow(/XAI_API_KEY/);
  });

  it("throws when OPENAI_API_KEY is missing for OpenAI", () => {
    process.env.LLM_PROVIDER = "openai";
    process.env.LLM_MODEL = "gpt-4o-mini";
    delete process.env.OPENAI_API_KEY;

    // OpenAI利用時はAPIキーが必須であることを明確に示す。
    expect(() => assertLlmEnvironment()).toThrow(/OPENAI_API_KEY/);
  });

  it("throws when ANTHROPIC_API_KEY is missing for Anthropic", () => {
    process.env.LLM_PROVIDER = "anthropic";
    process.env.LLM_MODEL = "claude-3-5-sonnet-20240620";
    delete process.env.ANTHROPIC_API_KEY;

    // Anthropic利用時はAPIキー不足を起動時に検知できることが重要。
    expect(() => assertLlmEnvironment()).toThrow(/ANTHROPIC_API_KEY/);
  });

  it("throws when GOOGLE_GENERATIVE_AI_API_KEY is missing for Google", () => {
    process.env.LLM_PROVIDER = "google";
    process.env.LLM_MODEL = "gemini-1.5-flash";
    delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;

    // Google利用時のキー不足は初期化時に検知できることが重要。
    expect(() => assertLlmEnvironment()).toThrow(/GOOGLE_GENERATIVE_AI_API_KEY/);
  });

  it("does not throw for mock provider", () => {
    process.env.LLM_PROVIDER = "mock";
    process.env.LLM_MODEL = "mock";

    // テスト用途のモックでは外部依存がないためエラーにしない。
    expect(() => assertLlmEnvironment()).not.toThrow();
  });
});
