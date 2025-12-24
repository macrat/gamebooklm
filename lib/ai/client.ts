import { openai } from "@ai-sdk/openai";
import { generateText, type CoreMessage, type ToolSet } from "ai";
import { getLlmMode } from "./mode";

const DEFAULT_MODEL = "grok-beta";

function getModel() {
  const apiKey = process.env.GROK_API_KEY;
  const baseURL = process.env.GROK_BASE_URL;
  const modelId = process.env.GROK_MODEL || DEFAULT_MODEL;

  if (!apiKey) {
    throw new Error("GROK_API_KEY is not configured");
  }

  return openai(modelId, {
    apiKey,
    baseURL,
  });
}

export async function generateWithModel(options: {
  system: string;
  messages: CoreMessage[];
  tools?: ToolSet;
  temperature?: number;
  maxTokens?: number;
}) {
  const mode = getLlmMode();
  if (mode === "mock") {
    return {
      text: "(mock response)",
      toolCalls: [],
    } as const;
  }

  return generateText({
    model: getModel(),
    system: options.system,
    messages: options.messages,
    tools: options.tools,
    temperature: options.temperature ?? 0.7,
    maxTokens: options.maxTokens,
    maxToolRoundtrips: 4,
  });
}
