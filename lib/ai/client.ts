import { createOpenAI } from "@ai-sdk/openai";
import { generateText, streamText, type CoreMessage } from "ai";
import { getLlmMode } from "./mode";

const DEFAULT_MODEL = "grok-beta";

export type LlmResult = {
  text: string;
  toolCalls?: unknown[];
  error?: string;
};

const MOCK_STREAM_CHUNKS = ["(mock", " response", ")"];

function getModel(): unknown {
  const apiKey = process.env.GROK_API_KEY;
  const baseURL = process.env.GROK_BASE_URL;
  const modelId = process.env.GROK_MODEL || DEFAULT_MODEL;

  if (!apiKey) {
    throw new Error("GROK_API_KEY is not configured");
  }

  const provider = createOpenAI({
    apiKey,
    baseURL,
    compatibility: "compatible",
    name: "xai",
  });

  return provider.chat(modelId as never) as unknown;
}

export async function generateWithModel(options: {
  system: string;
  messages: CoreMessage[];
  tools?: Record<string, unknown>;
  temperature?: number;
  maxTokens?: number;
}): Promise<LlmResult> {
  const mode = getLlmMode();
  if (mode === "mock") {
    return {
      text: "(mock response)",
      toolCalls: [],
    } as const;
  }

  try {
    const result = await generateText({
      model: getModel() as never,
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
  const mode = getLlmMode();
  if (mode === "mock") {
    // ストリーミングUIのテストを安定させるため、固定チャンクを順序通りに返す。
    for (const chunk of MOCK_STREAM_CHUNKS) {
      yield chunk;
    }
    return;
  }

  try {
    const result = await streamText({
      model: getModel() as never,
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
