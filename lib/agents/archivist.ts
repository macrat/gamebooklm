import { generateWithModel } from "../ai/client";
import { buildArchivistTools } from "../ai/tools";
import { buildAgentContext } from "./context";
import { notifyAgentStatus, type AgentStatusCallback } from "./status";

export function buildArchivistSystemPrompt(sessionId: string, generationId: number) {
  // 仕様にある「漏れなく記録」「矛盾回避」を明文化し、プロンプトをテスト可能に保つ。
  // runArchivist内で直接組み立てると文言変更の影響が追跡しづらいため、ここで集約する。
  return [
    "あなたはTRPGの記録係(Archivist)。",
    "新しく判明した事実をナレッジグラフに記録する。",
    "すべての情報を1つ残らず記録する。",
    "既存の情報と重複せず、矛盾が出ないよう注意する。",
    "必要に応じて search_chat_history / search_knowledge_graph / read_entity で確認する。",
    "更新は create_entity / rename_entity / add_observations / remove_observations / update_observations を使う。",
    "Relationは add_relations / remove_relations / update_relations を使う。",
    "ツール呼び出しで記録し、最後に完了メッセージだけを返す。",
    // 記録の解釈を誤らないよう、シーンと目標の文脈を共有する。
    buildAgentContext(sessionId, generationId),
  ].join("\n");
}

export async function runArchivist(
  sessionId: string,
  generationId: number,
  recentMessages: Array<{ role: string; content: string }>,
  onStatus?: AgentStatusCallback
) {
  notifyAgentStatus(onStatus, { agent: "archivist", state: "start" });
  try {
    const system = buildArchivistSystemPrompt(sessionId, generationId);

    const prompt = [
      "チャット記録:",
      ...recentMessages.map((msg) => `(${msg.role}) ${msg.content}`),
    ].join("\n");

    const result = await generateWithModel({
      system,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.3,
      // JSON解析ではなくツール呼び出しで更新することで、更新履歴と整合性を保ったまま記録を行う。
      tools: buildArchivistTools(sessionId, generationId),
    });

    if (result.error) {
      console.error("[Archivist] LLM error", result.error);
      return;
    }
  } finally {
    // Archivistは裏側で動くため、必ず完了通知を送ってUIの表示を閉じる。
    notifyAgentStatus(onStatus, { agent: "archivist", state: "done" });
  }
}
