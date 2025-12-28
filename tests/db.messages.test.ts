import { describe, expect, it } from "vitest";
import {
  addMessage,
  createGeneration,
  createSession,
  createSessionIntro,
  deleteMessage,
  getMessageByIdForSession,
  listMessages,
} from "@/lib/db/queries";

describe("messages", () => {
  it("filters edited messages from history", () => {
    const session = createSession("Messages");
    const gen = session.current_generation_id;

    const messageId = addMessage(session.id, gen, "user", "古い内容");
    const gen2 = createGeneration(session.id, "edit-message");
    addMessage(session.id, gen2, "user", "新しい内容", messageId);

    const messages = listMessages(session.id, gen2);
    expect(messages.length).toBe(1);
    expect(messages[0].content).toBe("新しい内容");
  });

  it("omits deleted messages", () => {
    const session = createSession("Delete Message");
    const gen = session.current_generation_id;

    const messageId = addMessage(session.id, gen, "user", "削除予定");
    const gen2 = createGeneration(session.id, "delete-message");
    deleteMessage(session.id, gen2, messageId);

    const messages = listMessages(session.id, gen2);
    expect(messages.length).toBe(0);
  });

  it("restores deleted messages when rolling back generations", () => {
    const session = createSession("Delete Rollback");
    const gen1 = session.current_generation_id;
    const messageId = addMessage(session.id, gen1, "assistant", "削除前の返答");

    const gen2 = createGeneration(session.id, "delete-message");
    deleteMessage(session.id, gen2, messageId);

    // 世代を戻すと削除前の履歴が参照できることを保証し、巻き戻し体験を守る。
    expect(listMessages(session.id, gen2)).toHaveLength(0);
    const restored = listMessages(session.id, gen1);
    expect(restored).toHaveLength(1);
    expect(restored[0].content).toBe("削除前の返答");
  });

  it("guards message lookup by session id", () => {
    const sessionA = createSession("Session A");
    const sessionB = createSession("Session B");
    const messageId = addMessage(
      sessionA.id,
      sessionA.current_generation_id,
      "user",
      "境界チェック"
    );

    // 他セッションのメッセージを引けないことを明示し、編集・削除の前提を固定する。
    expect(getMessageByIdForSession(sessionB.id, messageId)).toBeUndefined();
    expect(getMessageByIdForSession(sessionA.id, messageId)?.content).toBe(
      "境界チェック"
    );
  });

  it("excludes intro messages from list output", () => {
    const session = createSession("Intro Exclusion");
    const gen = session.current_generation_id;

    const userIntroId = addMessage(session.id, gen, "user", "導入の要望");
    const assistantIntroId = addMessage(session.id, gen, "assistant", "導入の返答");
    createSessionIntro(
      session.id,
      "導入の要望",
      "導入の返答",
      userIntroId,
      assistantIntroId
    );
    addMessage(session.id, gen, "user", "通常メッセージ");

    // イントロは別管理のため、履歴一覧から除外されることを保証する。
    const messages = listMessages(session.id, gen);
    expect(messages).toHaveLength(1);
    expect(messages[0].content).toBe("通常メッセージ");
  });
});
