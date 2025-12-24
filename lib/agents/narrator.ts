import type { CoreMessage } from "ai";
import { generateWithModel } from "../ai/client";
import { buildNarratorTools } from "../ai/tools";
import { getScene, listMessages, listTasks } from "../db/queries";

const SYSTEM_PROMPT = [
  "あなたはソロTRPGのゲームマスター(Narrator)。",
  "ユーザーの入力に対して物語を進める。",
  "未知の固有名詞が出た場合は search ツールで確認する。",
  "成功判定が必要な場合は dice_roll ツールを使う。",
  "ゲーム内時間や場所が更新されたら update_scene ツールを使う。",
  "プレイヤーの目標が更新されたら update_tasks ツールを使う。",
].join("\n");

export async function runNarrator(
  sessionId: string,
  generationId: number,
  userInput: string
) {
  const scene = getScene(sessionId, generationId);
  const tasks = listTasks(sessionId, generationId);
  const history = listMessages(sessionId, generationId).slice(-20);

  const system = [
    SYSTEM_PROMPT,
    "\n現在のシーン:",
    scene
      ? `日付: ${scene.in_game_date ?? "不明"}\n時間帯: ${scene.time_of_day ?? "不明"}\n場所: ${scene.location ?? "不明"}\nメモ: ${scene.notes ?? "なし"}`
      : "(未設定)",
    "\n現在の目標:",
    tasks.length > 0
      ? tasks.map((task) => `- [${task.status}] ${task.content}`).join("\n")
      : "(未設定)",
  ].join("\n");

  const messages: CoreMessage[] = [
    ...history.map((msg) => ({
      role: msg.role,
      content: msg.content,
    })),
    { role: "user", content: userInput },
  ];

  const result = await generateWithModel({
    system,
    messages,
    tools: buildNarratorTools(sessionId, generationId),
    temperature: 0.7,
  });

  if (result.error) {
    console.error("[Narrator] LLM error", result.error);
    return "LLMの応答を取得できませんでした。APIキー設定と接続状況を確認してください。";
  }

  return result.text?.trim() ?? "";
}
