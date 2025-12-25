import type { CoreMessage } from "ai";
import { generateWithModel } from "../ai/client";
import { buildNarratorTools } from "../ai/tools";
import { buildAgentContext } from "./context";
import { notifyAgentStatus, type AgentStatusCallback } from "./status";
import { listMessages } from "../db/queries";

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
  userInput: string,
  onStatus?: AgentStatusCallback
) {
  notifyAgentStatus(onStatus, { agent: "narrator", state: "start" });
  try {
    const { system, messages } = buildNarratorRequest(
      sessionId,
      generationId,
      userInput
    );

    const result = await generateWithModel({
      system,
      messages,
      tools: buildNarratorTools(sessionId, generationId, onStatus),
      temperature: 0.7,
    });

    if (result.error) {
      console.error("[Narrator] LLM error", result.error);
      return "LLMの応答を取得できませんでした。APIキー設定と接続状況を確認してください。";
    }

    return result.text?.trim() ?? "";
  } finally {
    // 成功/失敗に関わらず完了通知を出してUI側の待機表示を解除する。
    notifyAgentStatus(onStatus, { agent: "narrator", state: "done" });
  }
}

export function buildNarratorRequest(
  sessionId: string,
  generationId: number,
  userInput: string
) {
  const history = listMessages(sessionId, generationId).slice(-20);

  // ストリーミング/非ストリーミングの両方で同じSystemプロンプトを使い、挙動差を避ける。
  const system = [
    SYSTEM_PROMPT,
    // ナレーション時点でのシーンと目標を共有し、プレイヤーの状況認識を揃える。
    buildAgentContext(sessionId, generationId),
  ].join("\n");

  const messages: CoreMessage[] = [
    ...history.map((msg) => ({
      role: msg.role,
      content: msg.content,
    })),
    { role: "user", content: userInput },
  ];

  return { system, messages };
}
