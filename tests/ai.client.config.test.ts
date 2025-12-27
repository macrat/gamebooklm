import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { resolveLlmConfig } from "@/lib/ai/client";

const ENV_KEYS = [
  "LLM_PROVIDER",
  "LLM_MODEL",
  "XAI_API_KEY",
  "XAI_BASE_URL",
  "ANTHROPIC_API_KEY",
  "GOOGLE_GENERATIVE_AI_API_KEY",
  "OPENAI_API_KEY",
  "OPENAI_BASE_URL",
  "OLLAMA_API_KEY",
  "OLLAMA_BASE_URL",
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

describe("resolveLlmConfig", () => {
  it("defaults to xAI provider and respects xAI settings", () => {
    delete process.env.LLM_PROVIDER;
    delete process.env.LLM_MODEL;
    process.env.XAI_API_KEY = "test-key";
    process.env.XAI_BASE_URL = "https://api.example.test/v1";

    // モデル指定が無い場合でも既定値で起動でき、設定の移行負荷が増えないことを保証する。
    const config = resolveLlmConfig();
    expect(config.provider).toBe("xai");
    expect(config.modelId).toBe("grok-beta");
    expect(config.apiKey).toBe("test-key");
    expect(config.baseURL).toBe("https://api.example.test/v1");
  });

  it("allows model override via LLM_MODEL for xAI", () => {
    process.env.LLM_PROVIDER = "xai";
    process.env.LLM_MODEL = "grok-override";
    process.env.XAI_API_KEY = "test-key";

    // プロバイダに依存せず単一の変数で上書きできるようにして運用を簡素化する。
    const config = resolveLlmConfig();
    expect(config.provider).toBe("xai");
    expect(config.modelId).toBe("grok-override");
  });

  it("supports Ollama provider with default base URL", () => {
    process.env.LLM_PROVIDER = "ollama";
    process.env.LLM_MODEL = "llama3.2";
    delete process.env.OLLAMA_BASE_URL;
    delete process.env.OLLAMA_API_KEY;

    // ローカルLLMの既定URLを使いつつ、モデル指定で切り替えられることを確認する。
    const config = resolveLlmConfig();
    expect(config.provider).toBe("ollama");
    expect(config.modelId).toBe("llama3.2");
    expect(config.baseURL).toBe("http://localhost:11434/v1");
    expect(config.apiKey).toBe("ollama");
  });

  it("uses Ollama API key and base URL overrides when provided", () => {
    process.env.LLM_PROVIDER = "ollama";
    process.env.LLM_MODEL = "llama3.2";
    process.env.OLLAMA_BASE_URL = "http://ollama.internal/v1";
    process.env.OLLAMA_API_KEY = "ollama-key";

    // 明示指定のキーとURLが適用されることを確認し、運用時の切り替えを保証する。
    const config = resolveLlmConfig();
    expect(config.provider).toBe("ollama");
    expect(config.modelId).toBe("llama3.2");
    expect(config.baseURL).toBe("http://ollama.internal/v1");
    expect(config.apiKey).toBe("ollama-key");
  });

  it("supports OpenAI provider with default model", () => {
    process.env.LLM_PROVIDER = "openai";
    delete process.env.LLM_MODEL;
    process.env.OPENAI_API_KEY = "openai-key";

    // OpenAI用の既定モデルが選ばれ、APIキーが反映されることを確認する。
    const config = resolveLlmConfig();
    expect(config.provider).toBe("openai");
    expect(config.modelId).toBe("gpt-4o-mini");
    expect(config.apiKey).toBe("openai-key");
  });

  it("allows model override via LLM_MODEL for OpenAI", () => {
    process.env.LLM_PROVIDER = "openai";
    process.env.LLM_MODEL = "gpt-4o";
    process.env.OPENAI_API_KEY = "openai-key";

    // OpenAIでも共通のモデル上書きが効くことを確認し、運用の統一を守る。
    const config = resolveLlmConfig();
    expect(config.provider).toBe("openai");
    expect(config.modelId).toBe("gpt-4o");
  });

  it("supports Anthropic provider with default model", () => {
    process.env.LLM_PROVIDER = "anthropic";
    delete process.env.LLM_MODEL;
    process.env.ANTHROPIC_API_KEY = "anthropic-key";

    // Anthropic用の既定モデルが選ばれ、APIキーが反映されることを確認する。
    const config = resolveLlmConfig();
    expect(config.provider).toBe("anthropic");
    expect(config.modelId).toBe("claude-3-5-sonnet-20240620");
    expect(config.apiKey).toBe("anthropic-key");
  });

  it("supports Google provider with default model", () => {
    process.env.LLM_PROVIDER = "google";
    delete process.env.LLM_MODEL;
    process.env.GOOGLE_GENERATIVE_AI_API_KEY = "google-key";

    // Google Generative AIの既定モデルが選ばれ、APIキーが反映されることを確認する。
    const config = resolveLlmConfig();
    expect(config.provider).toBe("google");
    expect(config.modelId).toBe("gemini-1.5-flash");
    expect(config.apiKey).toBe("google-key");
  });

  it("treats empty OpenAI base URL as undefined", () => {
    process.env.LLM_PROVIDER = "openai";
    process.env.LLM_MODEL = "gpt-4o-mini";
    process.env.OPENAI_API_KEY = "openai-key";
    process.env.OPENAI_BASE_URL = "";

    // 空文字を渡しても未設定扱いで安全に動作することを保証する。
    const config = resolveLlmConfig();
    expect(config.baseURL).toBeUndefined();
  });

  it("supports mock provider for tests", () => {
    process.env.LLM_PROVIDER = "mock";
    delete process.env.LLM_MODEL;

    // テスト専用のモック設定が外部依存なしで使えることを確認する。
    const config = resolveLlmConfig();
    expect(config.provider).toBe("mock");
    expect(config.modelId).toBe("mock");
    expect(config.apiKey).toBe("");
  });

  it("treats empty xAI base URL as undefined", () => {
    delete process.env.LLM_PROVIDER;
    process.env.XAI_API_KEY = "test-key";
    process.env.XAI_BASE_URL = "   ";

    // 空白のみの指定は未設定扱いにしてSDKのエラーを防ぐ。
    const config = resolveLlmConfig();
    expect(config.baseURL).toBeUndefined();
  });

  it("trims LLM_PROVIDER before resolving", () => {
    process.env.LLM_PROVIDER = "  openai  ";
    delete process.env.LLM_MODEL;
    process.env.OPENAI_API_KEY = "openai-key";

    // 余計な空白が混入しても正しいプロバイダに解決されることを保証する。
    const config = resolveLlmConfig();
    expect(config.provider).toBe("openai");
  });

  it("throws for unknown LLM_PROVIDER values", () => {
    process.env.LLM_PROVIDER = "unknown-provider";

    // 許可されていない値は明確なエラーで起動時に気付けるようにする。
    expect(() => resolveLlmConfig()).toThrow(/Unknown LLM_PROVIDER/);
  });
});
