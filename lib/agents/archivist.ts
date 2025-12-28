import { generateWithModel } from "../ai/client";
import { buildArchivistTools } from "../ai/tools";
import { buildAgentContext } from "./context";
import { loadPromptTemplate } from "./prompt-templates";
import { notifyAgentStatus, type AgentStatusCallback } from "./status";

export function buildArchivistSystemPrompt(sessionId: string, generationId: number) {
  // 仕様にある「漏れなく記録」「矛盾回避」を明文化し、プロンプトをテスト可能に保つ。
  // 文言の改善をしやすくするため、テンプレートはファイルから読み込む。
  return [
    loadPromptTemplate("archivist"),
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
