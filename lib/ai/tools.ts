import { tool } from "ai";
import { z } from "zod";
import {
  addObservations,
  createTask,
  createEntity,
  listTasks,
  readEntity,
  renameEntity,
  removeObservations,
  updateObservations,
  updateScene,
  updateTask,
  deleteTask,
  createRelation,
  deleteRelation,
  listRelations,
  searchChatHistory,
  searchKnowledgeGraph,
  updateRelations,
} from "../db/queries";
import { runSearcher } from "../agents/searcher";
import type { AgentStatusCallback } from "../agents/status";

export function buildNarratorTools(
  sessionId: string,
  generationId: number,
  onStatus?: AgentStatusCallback
) {
  return {
    search: tool({
      description: "チャット履歴とナレッジグラフを検索して回答する",
      parameters: z.object({ query: z.string() }),
      execute: async ({ query }) => {
        // Searcherの開始/完了通知を行うため、状態コールバックを引き継ぐ。
        const response = await runSearcher(sessionId, generationId, query, onStatus);
        return response;
      },
    }),
    dice_roll: tool({
      description: "ダイスを振って結果を返す",
      parameters: z.object({
        sides: z.number().int().min(2),
        count: z.number().int().min(1).max(10),
      }),
      execute: async ({ sides, count }) => {
        const rolls = Array.from(
          { length: count },
          () => Math.floor(Math.random() * sides) + 1
        );
        const total = rolls.reduce((sum, value) => sum + value, 0);
        return { rolls, total };
      },
    }),
    update_scene: tool({
      description: "ゲーム内時間や場所などのシーン情報を更新する",
      parameters: z.object({
        in_game_date: z.string().optional(),
        time_of_day: z.string().optional(),
        location: z.string().optional(),
        notes: z.string().optional(),
      }),
      execute: async (payload) => {
        updateScene(sessionId, generationId, payload);
        return { ok: true };
      },
    }),
    update_tasks: tool({
      description: "プレイヤー目標を追加/更新/削除する",
      parameters: z.object({
        add: z.array(z.string()).optional(),
        update: z
          .array(
            z.object({
              target: z.string(),
              content: z.string().optional(),
              status: z.enum(["active", "done", "archived"]).optional(),
            })
          )
          .optional(),
        delete: z.array(z.string()).optional(),
      }),
      execute: async (payload) => {
        const existing = listTasks(sessionId, generationId);
        const findByContent = (content: string) =>
          existing.find(
            (task) => task.content.trim().toLowerCase() === content.trim().toLowerCase()
          );

        if (payload.add) {
          for (const content of payload.add) {
            if (!content.trim()) continue;
            createTask(sessionId, generationId, content.trim(), "active");
          }
        }

        if (payload.update) {
          for (const update of payload.update) {
            const task = findByContent(update.target);
            if (!task) continue;
            const nextContent = update.content?.trim() || task.content;
            const nextStatus = update.status ?? task.status;
            // LLMはtask_idを知らない前提のため、表示内容ベースで更新しても履歴が残る設計にする。
            if (!nextContent.trim()) continue;
            updateTask(sessionId, generationId, task.task_id, nextContent, nextStatus);
          }
        }

        if (payload.delete) {
          for (const content of payload.delete) {
            const task = findByContent(content);
            if (!task) continue;
            // 取り消し可能な履歴として残すため、物理削除ではなくdeletionsに記録する。
            deleteTask(sessionId, generationId, task.task_id);
          }
        }

        return { ok: true };
      },
    }),
  };
}

export function buildSearcherTools(sessionId: string, generationId: number) {
  // Searcherが参照専用ツールを通じて情報を取得できるようにし、回答の根拠を明示化する。
  return {
    search_chat_history: tool({
      description: "チャット履歴から全文検索して該当メッセージを返す",
      parameters: z.object({ query: z.string() }),
      execute: async ({ query }) => {
        return searchChatHistory(sessionId, generationId, query);
      },
    }),
    search_knowledge_graph: tool({
      description: "ナレッジグラフから全文検索してEntity/観察/Relationを返す",
      parameters: z.object({ query: z.string() }),
      execute: async ({ query }) => {
        return searchKnowledgeGraph(sessionId, generationId, query);
      },
    }),
    read_entity: tool({
      description: "EntityをUUIDまたは名前で取得し、関連Relationも返す",
      parameters: z.object({ identifier: z.string() }),
      execute: async ({ identifier }) => {
        return readEntity(sessionId, generationId, identifier);
      },
    }),
  };
}

export function buildArchivistTools(sessionId: string, generationId: number) {
  const resolveEntityUuid = (identifier: string) => {
    const trimmed = identifier.trim();
    if (!trimmed) return null;
    const existing = readEntity(sessionId, generationId, trimmed);
    if (existing) return existing.uuid;
    // Entityが存在しない場合は新規作成して整合性のある参照先を確保する。
    return createEntity(sessionId, generationId, trimmed, []);
  };

  return {
    search_chat_history: tool({
      description: "チャット履歴から全文検索して該当メッセージを返す",
      parameters: z.object({ query: z.string() }),
      execute: async ({ query }) => {
        return searchChatHistory(sessionId, generationId, query);
      },
    }),
    search_knowledge_graph: tool({
      description: "ナレッジグラフから全文検索してEntity/観察/Relationを返す",
      parameters: z.object({ query: z.string() }),
      execute: async ({ query }) => {
        return searchKnowledgeGraph(sessionId, generationId, query);
      },
    }),
    read_entity: tool({
      description: "EntityをUUIDまたは名前で取得し、関連Relationも返す",
      parameters: z.object({ identifier: z.string() }),
      execute: async ({ identifier }) => {
        return readEntity(sessionId, generationId, identifier);
      },
    }),
    create_entity: tool({
      description: "Entityを生成し、UUIDを返す",
      parameters: z.object({
        name: z.string(),
        observations: z.array(z.string()).optional(),
      }),
      execute: async ({ name, observations }) => {
        const trimmed = name.trim();
        if (!trimmed) {
          return { ok: false, error: "Invalid name" };
        }
        try {
          const uuid = createEntity(sessionId, generationId, trimmed, observations ?? []);
          return { ok: true, uuid };
        } catch (error) {
          const message = error instanceof Error ? error.message : "create_entity failed";
          return { ok: false, error: message };
        }
      },
    }),
    rename_entity: tool({
      description: "Entityの名前を変更する",
      parameters: z.object({ identifier: z.string(), name: z.string() }),
      execute: async ({ identifier, name }) => {
        const trimmed = name.trim();
        const uuid = resolveEntityUuid(identifier);
        if (!uuid || !trimmed) {
          return { ok: false, error: "Invalid rename request" };
        }
        try {
          renameEntity(sessionId, generationId, uuid, trimmed);
          return { ok: true };
        } catch (error) {
          const message = error instanceof Error ? error.message : "rename_entity failed";
          return { ok: false, error: message };
        }
      },
    }),
    add_observations: tool({
      description: "Entityに観察情報を追加する",
      parameters: z.object({
        identifier: z.string(),
        observations: z.array(z.string()),
      }),
      execute: async ({ identifier, observations }) => {
        const uuid = resolveEntityUuid(identifier);
        if (!uuid) return { ok: false, error: "Entity not found" };
        addObservations(sessionId, generationId, uuid, observations);
        return { ok: true };
      },
    }),
    remove_observations: tool({
      description: "観察情報をID指定で削除する",
      parameters: z.object({ observationIds: z.array(z.number().int()) }),
      execute: async ({ observationIds }) => {
        removeObservations(sessionId, generationId, observationIds);
        return { ok: true };
      },
    }),
    update_observations: tool({
      description: "観察情報を更新する",
      parameters: z.object({
        updates: z.array(
          z.object({
            id: z.number().int(),
            content: z.string(),
          })
        ),
      }),
      execute: async ({ updates }) => {
        updateObservations(sessionId, generationId, updates);
        return { ok: true };
      },
    }),
    add_relations: tool({
      description: "Relationを追加する",
      parameters: z.object({
        relations: z.array(
          z.object({
            from: z.string(),
            to: z.string(),
            relation: z.string(),
          })
        ),
      }),
      execute: async ({ relations }) => {
        const existing = listRelations(sessionId, generationId);
        for (const relation of relations) {
          const fromUuid = resolveEntityUuid(relation.from);
          const toUuid = resolveEntityUuid(relation.to);
          const trimmedRelation = relation.relation.trim();
          if (!fromUuid || !toUuid || !trimmedRelation) continue;
          const duplicate = existing.some(
            (item) =>
              item.from_entity_uuid === fromUuid &&
              item.to_entity_uuid === toUuid &&
              item.relation === trimmedRelation
          );
          if (duplicate) continue;
          const relationId = createRelation(
            sessionId,
            generationId,
            fromUuid,
            toUuid,
            trimmedRelation
          );
          existing.push({
            id: relationId,
            session_id: sessionId,
            from_entity_uuid: fromUuid,
            to_entity_uuid: toUuid,
            relation: trimmedRelation,
            generation_id: generationId,
          });
        }
        return { ok: true };
      },
    }),
    remove_relations: tool({
      description: "RelationをID指定で削除する",
      parameters: z.object({ relationIds: z.array(z.number().int()) }),
      execute: async ({ relationIds }) => {
        for (const relationId of relationIds) {
          deleteRelation(sessionId, generationId, relationId);
        }
        return { ok: true };
      },
    }),
    update_relations: tool({
      description: "Relationを更新する",
      parameters: z.object({
        updates: z.array(
          z.object({
            id: z.number().int(),
            from: z.string(),
            to: z.string(),
            relation: z.string(),
          })
        ),
      }),
      execute: async ({ updates }) => {
        const existing = listRelations(sessionId, generationId);
        const mapped: Array<{
          id: number;
          fromEntityUuid: string;
          toEntityUuid: string;
          relation: string;
        }> = [];
        for (const update of updates) {
          const fromUuid = resolveEntityUuid(update.from);
          const toUuid = resolveEntityUuid(update.to);
          const trimmedRelation = update.relation.trim();
          if (!fromUuid || !toUuid || !trimmedRelation) continue;
          const duplicate = existing.some(
            (item) =>
              item.id !== update.id &&
              item.from_entity_uuid === fromUuid &&
              item.to_entity_uuid === toUuid &&
              item.relation === trimmedRelation
          );
          if (duplicate) continue;
          // 同一バッチ内の更新結果を反映し、後続更新での重複検出に使う。
          const existingIndex = existing.findIndex((item) => item.id === update.id);
          if (existingIndex !== -1) {
            existing.splice(existingIndex, 1);
          }
          existing.push({
            id: update.id,
            session_id: sessionId,
            from_entity_uuid: fromUuid,
            to_entity_uuid: toUuid,
            relation: trimmedRelation,
            generation_id: generationId,
          });
          mapped.push({
            id: update.id,
            fromEntityUuid: fromUuid,
            toEntityUuid: toUuid,
            relation: trimmedRelation,
          });
        }

        if (mapped.length > 0) {
          updateRelations(sessionId, generationId, mapped);
        }
        return { ok: true };
      },
    }),
  };
}
