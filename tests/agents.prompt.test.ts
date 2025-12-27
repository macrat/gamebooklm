import { describe, expect, it } from "vitest";
import { buildArchivistSystemPrompt } from "@/lib/agents/archivist";
import { buildAgentContext } from "@/lib/agents/context";
import {
  createSession,
  createSessionIntro,
  createTask,
  updateScene,
} from "@/lib/db/queries";

describe("agent shared prompt context", () => {
  it("includes scene and task details in the shared context", () => {
    const session = createSession("Prompt Context");
    const gen = session.current_generation_id;

    updateScene(session.id, gen, {
      in_game_date: "王国暦1年",
      time_of_day: "朝",
      location: "城門",
      notes: "雨が降っている",
    });
    createTask(session.id, gen, "村へ向かう", "active");
    createTask(session.id, gen, "護衛任務を終える", "done");

    // 共有コンテキストにシーンと目標が含まれることで、全エージェントの判断を揃える。
    const context = buildAgentContext(session.id, gen);
    expect(context).toContain("現在のシーン:");
    expect(context).toContain("日付: 王国暦1年");
    expect(context).toContain("時間帯: 朝");
    expect(context).toContain("場所: 城門");
    expect(context).toContain("メモ: 雨が降っている");
    expect(context).toContain("現在の目標:");
    expect(context).toContain("- [active] 村へ向かう");
    expect(context).toContain("- [done] 護衛任務を終える");
  });

  it("includes session intro context when available", () => {
    const session = createSession("Intro Context");
    createSessionIntro(
      session.id,
      "砂漠の都市で始めたい。",
      "熱砂の街で物語が幕を開ける。"
    );

    // イントロが世代管理外でも文脈共有されることで、エージェントの認識を揃える。
    const context = buildAgentContext(session.id, session.current_generation_id);
    expect(context).toContain("セッションイントロ:");
    expect(context).toContain("要望: 砂漠の都市で始めたい。");
    expect(context).toContain("ナレーション: 熱砂の街で物語が幕を開ける。");
  });

  it("includes archivist requirements to record everything and avoid conflicts", () => {
    const session = createSession("Archivist Prompt");
    const gen = session.current_generation_id;

    // 仕様で要求された「漏れなく記録」「矛盾回避」が明文化されていることを保証する。
    const systemPrompt = buildArchivistSystemPrompt(session.id, gen);
    expect(systemPrompt).toContain("すべての情報を1つ残らず記録する。");
    expect(systemPrompt).toContain("矛盾が出ないよう注意する。");
  });
});
