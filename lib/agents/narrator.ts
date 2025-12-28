import type { CoreMessage } from "ai";
import { generateWithModel } from "../ai/client";
import { buildNarratorTools } from "../ai/tools";
import { buildAgentContext } from "./context";
import { loadPromptTemplate } from "./prompt-templates";
import { notifyAgentStatus, type AgentStatusCallback } from "./status";
import { listMessages } from "../db/queries";

const SYSTEM_PROMPT = loadPromptTemplate("narrator");
const INTRO_SYSTEM_PROMPT = loadPromptTemplate("narrator-intro");

function buildNarratorSystemPrompt(
  sessionId: string,
  generationId: number,
  basePrompt: string
) {
  return [
    basePrompt,
    // ナレーション時点でのシーンと目標を共有し、プレイヤーの状況認識を揃える。
    buildAgentContext(sessionId, generationId),
  ].join("\n");
}

export async function runNarrator(
  sessionId: string,
  generationId: number,
  userInput: string,
  onStatus?: AgentStatusCallback
) {
  notifyAgentStatus(onStatus, { agent: "narrator", state: "start" });
  try {
    const { system, messages } = buildNarratorRequest(sessionId, generationId, userInput);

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

export async function runNarratorIntro(
  sessionId: string,
  generationId: number,
  userInput: string,
  onStatus?: AgentStatusCallback
) {
  // 初回導入は世界観の説明が主目的なので、専用のプロンプトで生成する。
  notifyAgentStatus(onStatus, { agent: "narrator", state: "start" });
  try {
    const { system, messages } = buildNarratorIntroRequest(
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
      // イントロ生成失敗はセッション作成を止めるため、呼び出し元へ詳細を伝播する。
      throw new Error(result.error);
    }

    return result.text?.trim() ?? "";
  } finally {
    notifyAgentStatus(onStatus, { agent: "narrator", state: "done" });
  }
}

export function buildNarratorRequest(
  sessionId: string,
  generationId: number,
  userInput: string
) {
  const history = listMessages(sessionId, generationId).slice(-20);

  // 通常ターンは/api/chatのストリーミング経路でしか呼ばれず、非ストリーミングはテストでプロンプトを検証するために使うため、Systemプロンプトは共通化して差分検出を容易にする。
  const system = buildNarratorSystemPrompt(sessionId, generationId, SYSTEM_PROMPT);

  const messages: CoreMessage[] = [
    ...history.map((msg) => ({
      role: msg.role,
      content: msg.content,
    })),
    { role: "user", content: userInput },
  ];

  return { system, messages };
}

export function buildNarratorIntroRequest(
  sessionId: string,
  generationId: number,
  userInput: string
) {
  const history = listMessages(sessionId, generationId).slice(-20);
  const system = buildNarratorSystemPrompt(sessionId, generationId, INTRO_SYSTEM_PROMPT);

  const messages: CoreMessage[] = [
    ...history.map((msg) => ({
      role: msg.role,
      content: msg.content,
    })),
    { role: "user", content: userInput },
  ];

  return { system, messages };
}
