import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { createXai } from "@ai-sdk/xai";
import { generateText, streamText, type CoreMessage } from "ai";

const DEFAULT_XAI_MODEL = "grok-beta";
const DEFAULT_ANTHROPIC_MODEL = "claude-3-5-sonnet-20240620";
const DEFAULT_GOOGLE_MODEL = "gemini-1.5-flash";
const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";
const DEFAULT_OLLAMA_BASE_URL = "http://localhost:11434/v1";

type LlmProvider = "xai" | "anthropic" | "google" | "ollama" | "mock" | "openai";

export type LlmConfig = {
  provider: LlmProvider;
  modelId: string;
  apiKey: string;
  baseURL?: string;
};

export type LlmResult = {
  text: string;
  toolCalls?: unknown[];
  error?: string;
};

const MOCK_STREAM_CHUNKS = ["(mock", " response", ")"];

export function resolveLlmConfig(): LlmConfig {
  // 既存のGrok運用を壊さないため、未指定時はxAIを既定プロバイダとして扱う。
  const provider = resolveLlmProvider();
  // プロバイダ固有のモデル変数を廃止し、単一の上書き経路に集約して運用を簡素化する。
  const modelOverride = process.env.LLM_MODEL;

  if (provider === "mock") {
    // テスト専用の簡易プロバイダとして扱い、APIキーなどの外部依存を不要にする。
    return {
      provider,
      modelId: "mock",
      apiKey: "",
    };
  }

  if (provider === "ollama") {
    return {
      provider,
      // Ollamaはローカル運用が中心のため、指定が無ければ一般的な既定モデルに寄せて扱う。
      modelId: modelOverride || "llama3",
      // Ollamaはローカル実行が多いため、APIキーが無い場合はダミー値で互換APIを利用する。
      apiKey: process.env.OLLAMA_API_KEY || "ollama",
      baseURL: process.env.OLLAMA_BASE_URL || DEFAULT_OLLAMA_BASE_URL,
    };
  }

  if (provider === "openai") {
    // OpenAI用の環境変数を読み取り、未指定時は軽量モデルを既定にする。
    return {
      provider,
      modelId: modelOverride || DEFAULT_OPENAI_MODEL,
      apiKey: process.env.OPENAI_API_KEY || "",
      // 空文字を許容すると不正なURLで接続を試みるため、未設定扱いに正規化する。
      baseURL: normalizeOptionalBaseUrl(process.env.OPENAI_BASE_URL),
    };
  }

  if (provider === "anthropic") {
    // Anthropicはモデルの世代差が大きいため、既定モデルを明示して運用のずれを防ぐ。
    return {
      provider,
      modelId: modelOverride || DEFAULT_ANTHROPIC_MODEL,
      apiKey: process.env.ANTHROPIC_API_KEY || "",
    };
  }

  if (provider === "google") {
    // GoogleはAPIキーとモデル指定が揃わないと挙動が変わるため、既定モデルを用意する。
    return {
      provider,
      modelId: modelOverride || DEFAULT_GOOGLE_MODEL,
      apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY || "",
    };
  }

  return {
    provider: "xai",
    // 既存のxAI利用者向けに、明示指定が無い場合は既定モデルを維持する。
    modelId: modelOverride || DEFAULT_XAI_MODEL,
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
    return "xai";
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
}): Promise<LlmResult> {
  const config = resolveLlmConfig();
  if (config.provider === "mock") {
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

    return {
      text: result.text ?? "",
      toolCalls: result.toolCalls,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "LLM call failed";
    console.error("[LLM] generateWithModel failed", message);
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
  if (config.provider === "mock") {
    // ストリーミングUIのテストを安定させるため、固定チャンクを順序通りに返す。
    for (const chunk of MOCK_STREAM_CHUNKS) {
      yield chunk;
    }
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
        yield textPart;
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "LLM stream failed";
    console.error("[LLM] streamGenerateWithModel failed", message);
    throw new Error(message);
  }
}
