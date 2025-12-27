import { getScene, getSessionIntro, listTasks } from "../db/queries";

export function buildAgentContext(sessionId: string, generationId: number) {
  const intro = getSessionIntro(sessionId);
  const scene = getScene(sessionId, generationId);
  const tasks = listTasks(sessionId, generationId);

  // イントロは世代管理外の前提なので、毎回プロンプトへ明示して文脈を補完する。
  const introText = intro
    ? [
        "セッションイントロ:",
        intro.user_prompt ? `- 要望: ${intro.user_prompt}` : "- 要望: (未設定)",
        `- ナレーション: ${intro.assistant_message}`,
      ].join("\n")
    : "セッションイントロ: (未設定)";

  // どのエージェントでも同じ文脈を共有できるよう、シーンと目標の表現を共通化する。
  const sceneText = scene
    ? `日付: ${scene.in_game_date ?? "不明"}\n時間帯: ${scene.time_of_day ?? "不明"}\n場所: ${scene.location ?? "不明"}\nメモ: ${scene.notes ?? "なし"}`
    : "(未設定)";
  const taskText =
    tasks.length > 0
      ? tasks.map((task) => `- [${task.status}] ${task.content}`).join("\n")
      : "(未設定)";

  // Systemプロンプトにそのまま差し込めるよう、セクション見出しを含めた文字列にする。
  return [introText, "\n現在のシーン:", sceneText, "\n現在の目標:", taskText].join("\n");
}
