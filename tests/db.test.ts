import { describe, expect, it } from "vitest";
import {
  addMessage,
  createGeneration,
  createSession,
  getSession,
  listMessages,
  listSessions,
  rollbackSession,
} from "@/lib/db/queries";

describe("database lifecycle", () => {
  it("creates sessions and generations", () => {
    const session = createSession("Test Session", "Intro");
    const sessions = listSessions();

    expect(sessions.length).toBe(1);
    expect(sessions[0].id).toBe(session.id);
    expect(session.current_generation_id).toBeGreaterThan(0);
  });

  it("records and edits messages per generation", () => {
    const session = createSession("Story", null);
    const gen1 = session.current_generation_id;

    const messageId = addMessage(session.id, gen1, "user", "first");
    const gen2 = createGeneration(session.id, "edit");
    addMessage(session.id, gen2, "user", "first edit", messageId);

    const messages = listMessages(session.id, gen2);
    expect(messages.length).toBe(1);
    expect(messages[0].content).toBe("first edit");
  });

  it("rolls back to earlier generations", () => {
    const session = createSession("Rollback", null);
    const gen1 = session.current_generation_id;
    addMessage(session.id, gen1, "user", "hello");

    const gen2 = createGeneration(session.id, "next");
    addMessage(session.id, gen2, "assistant", "reply");

    rollbackSession(session.id, gen1);
    const updated = getSession(session.id);

    expect(updated?.current_generation_id).toBe(gen1);
  });
});
