import type { CoreMessage } from "ai";
import type { RelationRecord } from "../types/models";
import { generateWithModel } from "../ai/client";
import { buildSearcherTools } from "../ai/tools";
import { buildAgentContext } from "./context";
import { notifyAgentStatus, type AgentStatusCallback } from "./status";
import {
  searchChatHistory,
  searchKnowledgeGraph,
  listEntities,
  listRelations,
} from "../db/queries";

export async function runSearcher(
  sessionId: string,
  generationId: number,
  question: string,
  onStatus?: AgentStatusCallback
) {
  notifyAgentStatus(onStatus, { agent: "searcher", state: "start" });
  try {
    const chatMatches = searchChatHistory(sessionId, generationId, question);
    const graphMatches = searchKnowledgeGraph(sessionId, generationId, question);

    const hasMatches =
      chatMatches.length > 0 ||
      graphMatches.entities.length > 0 ||
      graphMatches.observations.length > 0 ||
      graphMatches.relations.length > 0;

    if (!hasMatches) {
      return "情報が記録されていない";
    }

    const entities = listEntities(sessionId, generationId);
    const relations = listRelations(sessionId, generationId);

    const system = [
      "あなたはTRPGの検索専用エージェント(Searcher)。",
      "ナレッジグラフとチャット履歴を参照し、質問に自然文で答える。",
      "記録が無い場合は『情報が記録されていない』と返す。",
      "必要に応じて search_chat_history / search_knowledge_graph / read_entity ツールを使う。",
      // ゲーム内時間や目標を共有することで、検索対象の優先度や文脈を保つ。
      buildAgentContext(sessionId, generationId),
    ].join("\n");

    const chatContext = chatMatches
      .slice(-6)
      .map((msg) => `- (${msg.role}) ${msg.content}`)
      .join("\n");

    const entityContext = entities
      .slice(0, 10)
      .map((entity) => `- ${entity.name} (${entity.uuid})`)
      .join("\n");

    const entityNameMap = new Map(
      entities.map((entity) => [entity.uuid, entity.name])
    );
    const relationContext = formatRelationContext(relations, entityNameMap);

    const messages: CoreMessage[] = [
      {
        role: "user",
        content: [
          `質問: ${question}`,
          "\n参考チャット履歴:",
          chatContext || "(該当なし)",
          "\n既存Entity:",
          entityContext || "(該当なし)",
          "\n既存Relation:",
          relationContext || "(該当なし)",
        ].join("\n"),
      },
    ];

    const result = await generateWithModel({
      system,
      messages,
      // 検索結果の根拠を明確にするため、ツール経由で参照できるようにする。
      tools: buildSearcherTools(sessionId, generationId),
      temperature: 0.2,
    });

    if (result.error) {
      console.error("[Searcher] LLM error", result.error);
      return "情報が記録されていない";
    }

    const text = result.text?.trim();
    if (!text) return "情報が記録されていない";
    return text;
  } finally {
    // 検索が早期終了しても完了通知を必ず送る。
    notifyAgentStatus(onStatus, { agent: "searcher", state: "done" });
  }
}

export function formatRelationContext(
  relations: RelationRecord[],
  entityNameMap: Map<string, string>
) {
  // UUIDだけだと理解しづらいため、可能な限りEntity名を使って関係を表現する。
  return relations
    .slice(0, 10)
    .map((relation) => {
      const fromLabel =
        entityNameMap.get(relation.from_entity_uuid) ?? relation.from_entity_uuid;
      const toLabel = entityNameMap.get(relation.to_entity_uuid) ?? relation.to_entity_uuid;
      return `- ${fromLabel} -> ${toLabel}: ${relation.relation}`;
    })
    .join("\n");
}
