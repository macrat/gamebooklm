import { describe, expect, it } from "vitest";
import { runNarrator } from "@/lib/agents/narrator";
import { runSearcher } from "@/lib/agents/searcher";
import { runArchivist } from "@/lib/agents/archivist";
import { addMessage, createSession } from "@/lib/db/queries";

const fallbackMessage =
  "LLMの応答を取得できませんでした。APIキー設定と接続状況を確認してください。";

function withMissingKey<T>(fn: () => Promise<T>) {
  const previousProvider = process.env.LLM_PROVIDER;
  const previousKey = process.env.XAI_API_KEY;
  const previousModel = process.env.LLM_MODEL;
  // 実プロバイダに切り替えて、APIキー欠如のエラー処理を検証する。
  process.env.LLM_PROVIDER = "xai";
  process.env.LLM_MODEL = "grok-beta";
  delete process.env.XAI_API_KEY;

  return fn().finally(() => {
    if (previousProvider === undefined) {
      delete process.env.LLM_PROVIDER;
    } else {
      process.env.LLM_PROVIDER = previousProvider;
    }
    if (previousModel === undefined) {
      delete process.env.LLM_MODEL;
    } else {
      process.env.LLM_MODEL = previousModel;
    }
    if (previousKey) {
      process.env.XAI_API_KEY = previousKey;
    }
  });
}

describe("LLM error handling", () => {
  it("returns fallback message when API key is missing", async () => {
    const session = createSession("Narrator Error");
    const gen = session.current_generation_id;

    const response = await withMissingKey(() =>
      runNarrator(session.id, gen, "状況を説明して")
    );

    expect(response).toBe(fallbackMessage);
  });

  it("searcher returns default text when API call fails", async () => {
    const session = createSession("Searcher Error");
    const gen = session.current_generation_id;
    addMessage(session.id, gen, "user", "灯台の情報");

    const response = await withMissingKey(() => runSearcher(session.id, gen, "灯台"));

    expect(response).toBe("情報が記録されていない");
  });

  it("archivist does not throw when API call fails", async () => {
    const session = createSession("Archivist Error");
    const gen = session.current_generation_id;

    await withMissingKey(() =>
      runArchivist(session.id, gen, [{ role: "assistant", content: "テスト" }])
    );
  });
});
