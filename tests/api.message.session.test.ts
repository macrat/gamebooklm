import { describe, expect, it } from "vitest";
import { addMessage, createSession, getSession, listMessages } from "@/lib/db/queries";

describe("message api session guard", () => {
  it("rejects editing a message from another session", async () => {
    const { PATCH } = await import("@/app/api/message/route");
    const sessionA = createSession("Session A", null);
    const sessionB = createSession("Session B", null);
    const messageId = addMessage(
      sessionA.id,
      sessionA.current_generation_id,
      "user",
      "他セッションの内容"
    );

    // 別セッションのメッセージ編集は履歴が壊れるため、APIが拒否することを確認する。
    const response = await PATCH(
      new Request("http://localhost/api/message", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: sessionB.id,
          messageId,
          content: "不正な更新",
        }),
      })
    );

    expect(response.status).toBe(404);
    expect(getSession(sessionB.id)?.current_generation_id).toBe(
      sessionB.current_generation_id
    );
    expect(listMessages(sessionB.id, sessionB.current_generation_id)).toHaveLength(0);
  });

  it("rejects deleting a message from another session", async () => {
    const { DELETE } = await import("@/app/api/message/route");
    const sessionA = createSession("Session A", null);
    const sessionB = createSession("Session B", null);
    const messageId = addMessage(
      sessionA.id,
      sessionA.current_generation_id,
      "assistant",
      "他セッションのメッセージ"
    );

    // 関係のないセッションの削除操作を遮断し、世代の進行を発生させない。
    const response = await DELETE(
      new Request("http://localhost/api/message", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: sessionB.id,
          messageId,
        }),
      })
    );

    expect(response.status).toBe(404);
    expect(getSession(sessionB.id)?.current_generation_id).toBe(
      sessionB.current_generation_id
    );
  });

  it("edits a message within the same session", async () => {
    const { PATCH } = await import("@/app/api/message/route");
    const session = createSession("Session", null);
    const messageId = addMessage(
      session.id,
      session.current_generation_id,
      "user",
      "編集前"
    );

    // 正常系として、同一セッションでの編集が新しい世代に反映されることを確認する。
    const response = await PATCH(
      new Request("http://localhost/api/message", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: session.id,
          messageId,
          content: "編集後",
        }),
      })
    );

    expect(response.status).toBe(200);
    const payload = (await response.json()) as { generationId: number };
    const messages = listMessages(session.id, payload.generationId);
    expect(messages).toHaveLength(1);
    expect(messages[0].content).toBe("編集後");
  });
});
