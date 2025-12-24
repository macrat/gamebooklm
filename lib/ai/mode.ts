export type LlmMode = "live" | "mock";

export function getLlmMode(): LlmMode {
  const mode = process.env.LLM_MODE?.toLowerCase();
  return mode === "mock" ? "mock" : "live";
}
