import { describe, expect, it } from "vitest";
import {
  addMessage,
  createSession,
  deleteSession,
  getSession,
  listMessages,
  listSessions,
} from "@/lib/db/queries";

describe("session deletion", () => {
  it("セッション削除で関連データも参照不能になる", () => {
    // セッション削除時に孤立データが残らないことを確認し、ストレージ肥大化を防ぐ。
    const session = createSession("Delete", null);
    addMessage(session.id, session.current_generation_id, "user", "hello");

    expect(listSessions()).toHaveLength(1);

    deleteSession(session.id);

    expect(getSession(session.id)).toBeUndefined();
    expect(listMessages(session.id, session.current_generation_id)).toHaveLength(0);
  });
});
