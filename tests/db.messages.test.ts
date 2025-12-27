import { describe, expect, it } from "vitest";
import {
  addMessage,
  createGeneration,
  createSession,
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
});
