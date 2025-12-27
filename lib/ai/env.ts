import { resolveLlmConfig } from "@/lib/ai/client";

type LlmProvider = "xai" | "anthropic" | "google" | "ollama" | "mock" | "openai";

export function assertLlmEnvironment(): void {
  // 実際の利用時と同じ優先順位で設定を解決し、起動時チェックと実行時の差異を無くす。
  const config = resolveLlmConfig();
  const missingKeys: string[] = [];

  if (config.provider === "xai" && !config.apiKey) {
    // xAIのAPIキーが無いとモデル呼び出しが失敗するため、起動時に明確化する。
    missingKeys.push("XAI_API_KEY");
  }

  if (config.provider === "openai" && !config.apiKey) {
    missingKeys.push("OPENAI_API_KEY");
  }

  if (config.provider === "anthropic" && !config.apiKey) {
    // AnthropicはAPIキーが必須のため、不足時に起動時エラーで通知する。
    missingKeys.push("ANTHROPIC_API_KEY");
  }

  if (config.provider === "google" && !config.apiKey) {
    // Google Generative AIはAPIキー不足だと即座に失敗するため起動時に検知する。
    missingKeys.push("GOOGLE_GENERATIVE_AI_API_KEY");
  }

  if (config.provider === "ollama" && !config.baseURL) {
    missingKeys.push("OLLAMA_BASE_URL");
  }

  // mockはテスト用途のため、外部依存が無い前提で必須チェックから除外する。
  if (missingKeys.length === 0) {
    return;
  }

  const providerLabel: LlmProvider = config.provider;
  // 起動時に必須キー不足を明示することで、実行時エラーや曖昧な失敗を防ぐ。
  throw new Error(`LLM provider "${providerLabel}" requires: ${missingKeys.join(", ")}`);
}
