import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { createXai } from "@ai-sdk/xai";
import { generateText, streamText, type CoreMessage } from "ai";

const DEFAULT_OLLAMA_BASE_URL = "http://localhost:11434/v1";

type LlmProvider = "xai" | "anthropic" | "google" | "ollama" | "mock" | "openai";

export type LlmConfig = {
  provider: LlmProvider;
  modelId: string;
  apiKey: string;
  baseURL?: string;
};

const MOCK_STREAM_CHUNKS = ["(mock", " response", ")"];
const LLM_DEBUG_PREFIX = "[LLM DEBUG]";

const isLlmDebugEnabled = () => {
  const rawValue = process.env.LLM_DEBUG;
  if (!rawValue) return false;
  const normalized = rawValue.trim().toLowerCase();
  return normalized === "1" || normalized === "true" || normalized === "yes";
};

const logLlmDebug = (message: string, payload?: unknown) => {
  if (!isLlmDebugEnabled()) return;
  // デバッグ目的のため、APIキーなど秘匿情報は含めずに入出力を記録する。
  if (payload === undefined) {
    console.info(`${LLM_DEBUG_PREFIX} ${message}`);
    return;
  }
  console.info(`${LLM_DEBUG_PREFIX} ${message}`, payload);
};

export function resolveLlmConfig(): LlmConfig {
  const provider = resolveLlmProvider();
  // LLM_MODELは必須のため、起動時に欠落を検知して明示的に失敗させる。
  const modelId = resolveRequiredModelId();

  if (provider === "mock") {
    // テスト専用の簡易プロバイダとして扱い、APIキーなどの外部依存を不要にする。
    return {
      provider,
      modelId,
      apiKey: "",
    };
  }

  if (provider === "ollama") {
    return {
      provider,
      modelId,
      // Ollamaはローカル実行が多いため、APIキーが無い場合はダミー値で互換APIを利用する。
      apiKey: process.env.OLLAMA_API_KEY || "ollama",
      baseURL: process.env.OLLAMA_BASE_URL || DEFAULT_OLLAMA_BASE_URL,
    };
  }

  if (provider === "openai") {
    // OpenAI用の環境変数を読み取り、必須指定のモデルに統一して動作を明確化する。
    return {
      provider,
      modelId,
      apiKey: process.env.OPENAI_API_KEY || "",
      // 空文字を許容すると不正なURLで接続を試みるため、未設定扱いに正規化する。
      baseURL: normalizeOptionalBaseUrl(process.env.OPENAI_BASE_URL),
    };
  }

  if (provider === "anthropic") {
    // Anthropicはモデルの世代差が大きいため、運用時に必ず明示指定させる。
    return {
      provider,
      modelId,
      apiKey: process.env.ANTHROPIC_API_KEY || "",
    };
  }

  if (provider === "google") {
    // GoogleはAPIキーとモデル指定が揃わないと挙動が変わるため、必須指定に統一する。
    return {
      provider,
      modelId,
      apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY || "",
    };
  }

  return {
    provider: "xai",
    modelId,
    // 要件定義に合わせてxAIのキー名を明示し、運用時の混乱を避ける。
    apiKey: process.env.XAI_API_KEY || "",
    // 空文字/空白のみの指定は未設定扱いにし、SDK側の不正URLエラーを避ける。
    baseURL: normalizeOptionalBaseUrl(process.env.XAI_BASE_URL),
  };
}

function normalizeOptionalBaseUrl(value: string | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  const trimmed = value.trim();
  // UIやenvテンプレートで空文字が入ることを想定し、未設定と同じ扱いに統一する。
  return trimmed ? trimmed : undefined;
}

function resolveLlmProvider(): LlmProvider {
  const rawProvider = process.env.LLM_PROVIDER;
  if (rawProvider === undefined) {
    // 要件定義で必須とされているため、未設定時は起動前に失敗させる。
    throw new Error(
      'LLM_PROVIDER is required. Allowed values: "xai", "anthropic", "google", "openai", "ollama", "mock".'
    );
  }

  const trimmed = rawProvider.trim().toLowerCase();
  if (!trimmed) {
    // 空白だけの入力を許すと意図しない既定値にフォールバックするため、明示的に拒否する。
    throw new Error(
      'LLM_PROVIDER is empty. Allowed values: "xai", "anthropic", "google", "openai", "ollama", "mock".'
    );
  }

  if (
    trimmed === "xai" ||
    trimmed === "anthropic" ||
    trimmed === "google" ||
    trimmed === "openai" ||
    trimmed === "ollama" ||
    trimmed === "mock"
  ) {
    return trimmed;
  }

  // 許可された値のみを受け付け、誤入力を起動時に気付けるようにする。
  throw new Error(
    `Unknown LLM_PROVIDER "${rawProvider}". Allowed values: "xai", "anthropic", "google", "openai", "ollama", "mock".`
  );
}

function resolveRequiredModelId(): string {
  const rawModel = process.env.LLM_MODEL;
  if (rawModel === undefined) {
    // 必須モデル指定が欠落するとプロバイダ既定値との差異が起きるため起動時に止める。
    throw new Error("LLM_MODEL is required.");
  }
  const trimmed = rawModel.trim();
  if (!trimmed) {
    // 空文字のまま起動すると意図しないモデル選択になるため明示的に拒否する。
    throw new Error("LLM_MODEL is empty.");
  }
  return trimmed;
}

function getModel(config: LlmConfig): unknown {
  if (config.provider === "mock") {
    throw new Error("Mock provider does not create a model");
  }
  if (config.provider === "xai" && !config.apiKey) {
    throw new Error("XAI_API_KEY is not configured");
  }
  if (config.provider === "anthropic" && !config.apiKey) {
    throw new Error("ANTHROPIC_API_KEY is not configured");
  }
  if (config.provider === "google" && !config.apiKey) {
    throw new Error("GOOGLE_GENERATIVE_AI_API_KEY is not configured");
  }
  if (config.provider === "openai" && !config.apiKey) {
    throw new Error("OPENAI_API_KEY is not configured");
  }

  if (config.provider === "xai") {
    // Grok専用SDKを使うことで、互換層依存を避けつつ接続の安定性を高める。
    const provider = createXai({
      apiKey: config.apiKey,
      baseURL: config.baseURL,
    });
    return provider.chat(config.modelId as never) as unknown;
  }

  if (config.provider === "anthropic") {
    // Anthropic専用SDKを使い、APIキーの扱いを明確にして安定した呼び出しを行う。
    const provider = createAnthropic({
      apiKey: config.apiKey,
    });
    return provider.chat(config.modelId as never) as unknown;
  }

  if (config.provider === "google") {
    // Google Generative AI SDKでモデルを構築し、APIキーの設定ミスを避ける。
    const provider = createGoogleGenerativeAI({
      apiKey: config.apiKey,
    });
    return provider.chat(config.modelId as never) as unknown;
  }

  const provider = createOpenAI({
    apiKey: config.apiKey,
    baseURL: config.baseURL,
    // OllamaはOpenAI互換APIのため互換モードで扱う。
    ...(config.provider === "ollama" ? { compatibility: "compatible" as const } : {}),
    name: config.provider,
  });

  return provider.chat(config.modelId as never) as unknown;
}

export async function generateWithModel(options: {
  system: string;
  messages: CoreMessage[];
  tools?: Record<string, unknown>;
  temperature?: number;
  maxTokens?: number;
}): Promise<{ text: string; toolCalls?: unknown[]; error?: string }> {
  const config = resolveLlmConfig();
  logLlmDebug("generate request", {
    provider: config.provider,
    modelId: config.modelId,
    system: options.system,
    messages: options.messages,
    tools: options.tools,
    temperature: options.temperature ?? 0.7,
    maxTokens: options.maxTokens,
  });
  if (config.provider === "mock") {
    logLlmDebug("generate response", { text: "(mock response)", toolCalls: [] });
    return {
      text: "(mock response)",
      toolCalls: [],
    } as const;
  }

  try {
    const result = await generateText({
      model: getModel(config) as never,
      system: options.system,
      messages: options.messages,
      tools: options.tools as never,
      temperature: options.temperature ?? 0.7,
      maxTokens: options.maxTokens,
      maxToolRoundtrips: 4,
    });

    logLlmDebug("generate response", {
      text: result.text ?? "",
      toolCalls: result.toolCalls,
    });
    return {
      text: result.text ?? "",
      toolCalls: result.toolCalls,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "LLM call failed";
    console.error("[LLM] generateWithModel failed", message);
    logLlmDebug("generate error", { error: message });
    return {
      text: "",
      toolCalls: [],
      error: message,
    };
  }
}

export async function* streamGenerateWithModel(options: {
  system: string;
  messages: CoreMessage[];
  tools?: Record<string, unknown>;
  temperature?: number;
  maxTokens?: number;
}): AsyncGenerator<string> {
  const config = resolveLlmConfig();
  logLlmDebug("stream request", {
    provider: config.provider,
    modelId: config.modelId,
    system: options.system,
    messages: options.messages,
    tools: options.tools,
    temperature: options.temperature ?? 0.7,
    maxTokens: options.maxTokens,
  });
  if (config.provider === "mock") {
    // ストリーミングUIのテストを安定させるため、固定チャンクを順序通りに返す。
    for (const chunk of MOCK_STREAM_CHUNKS) {
      logLlmDebug("stream chunk", { chunk });
      yield chunk;
    }
    logLlmDebug("stream complete");
    return;
  }

  if (config.provider === "anthropic") {
    // Anthropicのストリーム形式はSDK側でstream-startを返すため、非ストリーミングで互換性を確保する。
    const result = await generateWithModel(options);
    if (result.error) {
      logLlmDebug("stream error", { error: result.error });
      throw new Error(result.error);
    }
    if (result.text) {
      logLlmDebug("stream chunk", { chunk: result.text });
      yield result.text;
    }
    logLlmDebug("stream complete");
    return;
  }

  try {
    const result = await streamText({
      model: getModel(config) as never,
      system: options.system,
      messages: options.messages,
      tools: options.tools as never,
      temperature: options.temperature ?? 0.7,
      maxTokens: options.maxTokens,
      maxToolRoundtrips: 4,
    });

    for await (const textPart of result.textStream) {
      if (textPart) {
        logLlmDebug("stream chunk", { chunk: textPart });
        yield textPart;
      }
    }
    logLlmDebug("stream complete");
  } catch (error) {
    const message = error instanceof Error ? error.message : "LLM stream failed";
    console.error("[LLM] streamGenerateWithModel failed", message);
    logLlmDebug("stream error", { error: message });
    throw new Error(message);
  }
}
