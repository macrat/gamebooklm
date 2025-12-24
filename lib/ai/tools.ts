import { tool } from "ai";
import { z } from "zod";
import {
  createTask,
  listTasks,
  updateScene,
  updateTask,
} from "../db/queries";
import { runSearcher } from "../agents/searcher";

export function buildNarratorTools(sessionId: string, generationId: number) {
  return {
    search: tool({
      description: "チャット履歴とナレッジグラフを検索して回答する",
      parameters: z.object({ query: z.string() }),
      execute: async ({ query }) => {
        const response = await runSearcher(sessionId, generationId, query);
        return response;
      },
    }),
    dice_roll: tool({
      description: "ダイスを振って結果を返す",
      parameters: z.object({ sides: z.number().int().min(2), count: z.number().int().min(1).max(10) }),
      execute: async ({ sides, count }) => {
        const rolls = Array.from({ length: count }, () =>
          Math.floor(Math.random() * sides) + 1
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
      description: "プレイヤー目標を追加/完了/アーカイブする",
      parameters: z.object({
        add: z.array(z.string()).optional(),
        complete: z.array(z.string()).optional(),
        archive: z.array(z.string()).optional(),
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

        if (payload.complete) {
          for (const content of payload.complete) {
            const task = findByContent(content);
            if (!task) continue;
            updateTask(sessionId, generationId, task.task_id, task.content, "done");
          }
        }

        if (payload.archive) {
          for (const content of payload.archive) {
            const task = findByContent(content);
            if (!task) continue;
            updateTask(sessionId, generationId, task.task_id, task.content, "archived");
          }
        }

        return { ok: true };
      },
    }),
  };
}
