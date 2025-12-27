import { describe, expect, it } from "vitest";
import {
  addMessage,
  createGeneration,
  createSession,
  getSessionIntro,
  getSession,
  listMessages,
  listSessions,
  rollbackSession,
} from "@/lib/db/queries";
import { getDb } from "@/lib/db/index";

describe("database lifecycle", () => {
  it("creates sessions and generations", () => {
    const session = createSession("Test Session");
    const sessions = listSessions();

    expect(sessions.length).toBe(1);
    expect(sessions[0].id).toBe(session.id);
    expect(session.current_generation_id).toBeGreaterThan(0);
  });

  it("records and edits messages per generation", () => {
    const session = createSession("Story");
    const gen1 = session.current_generation_id;

    const messageId = addMessage(session.id, gen1, "user", "first");
    const gen2 = createGeneration(session.id, "edit");
    addMessage(session.id, gen2, "user", "first edit", messageId);

    const messages = listMessages(session.id, gen2);
    expect(messages.length).toBe(1);
    expect(messages[0].content).toBe("first edit");
  });

  it("rolls back to earlier generations", () => {
    const session = createSession("Rollback");
    const gen1 = session.current_generation_id;
    addMessage(session.id, gen1, "user", "hello");

    const gen2 = createGeneration(session.id, "next");
    addMessage(session.id, gen2, "assistant", "reply");

    rollbackSession(session.id, gen1);
    const updated = getSession(session.id);

    expect(updated?.current_generation_id).toBe(gen1);
  });

  it("migrates legacy intro messages into session_intros", () => {
    const session = createSession("Legacy Intro");
    const gen = session.current_generation_id;
    const userId = addMessage(session.id, gen, "user", "旧イントロ要望");
    const assistantId = addMessage(session.id, gen, "assistant", "旧イントロ本文");

    const db = getDb();
    // 旧仕様のデータを再現し、intro_message_idを直接設定して移行処理を検証する。
    db.prepare("UPDATE sessions SET intro_message_id = ? WHERE id = ?").run(
      assistantId,
      session.id
    );

    const intro = getSessionIntro(session.id);
    expect(intro?.user_prompt).toBe("旧イントロ要望");
    expect(intro?.assistant_message).toBe("旧イントロ本文");
    expect(intro?.user_message_id).toBe(userId);
    expect(intro?.assistant_message_id).toBe(assistantId);

    // 移行後はイントロ用メッセージが履歴に含まれないことを確認する。
    const messages = listMessages(session.id, gen);
    expect(messages.length).toBe(0);
  });
});
