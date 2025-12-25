import { describe, expect, it, vi } from "vitest";
import { getSession, listMessages } from "@/lib/db/queries";

vi.mock("@/lib/agents/narrator", () => ({
  runNarrator: vi.fn(async () => "夜の街に霧が立ちこめ、物語が始まる。"),
}));

vi.mock("@/lib/agents/archivist", () => ({
  runArchivist: vi.fn(async () => undefined),
}));

describe("session intro", () => {
  it("stores narrator-generated intro instead of raw user input", async () => {
    const { POST } = await import("@/app/api/session/route");
    const { runArchivist } = await import("@/lib/agents/archivist");
    const intro = "探偵として事件に挑む。";

    // APIルート経由でもイントロの整形と保存が正しく行われることを確認する。
    const response = await POST(
      new Request("http://localhost/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Test Session", intro }),
      })
    );
    const payload = (await response.json()) as {
      session: { id: string; intro_message_id?: number };
    };
    const sessionId = payload.session.id;
    const stored = getSession(sessionId);
    expect(stored?.intro_message_id).toBe(payload.session.intro_message_id);

    const messages = listMessages(sessionId, stored?.current_generation_id ?? 0);
    const userMessage = messages.find((msg) => msg.role === "user");
    const assistantMessage = messages.find((msg) => msg.role === "assistant");

    expect(userMessage?.content).toBe(intro);
    expect(assistantMessage?.content).toBe("夜の街に霧が立ちこめ、物語が始まる。");
    expect(assistantMessage?.content).not.toBe(intro);
    // イントロは初回ターンとして記録されるべきなので、Archivist呼び出しで内容が渡ることを検証する。
    expect(vi.mocked(runArchivist)).toHaveBeenCalledWith(
      sessionId,
      stored?.current_generation_id ?? 0,
      [
        { role: "user", content: intro },
        { role: "assistant", content: "夜の街に霧が立ちこめ、物語が始まる。" },
      ]
    );
  });

  it("renames and deletes sessions via API routes", async () => {
    const { POST, PATCH, DELETE } = await import("@/app/api/session/route");

    const createResponse = await POST(
      new Request("http://localhost/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Before Rename" }),
      })
    );
    const created = (await createResponse.json()) as { session: { id: string } };

    // セッション名の変更と削除が同じAPI経由で行えることを確認し、UI操作の一貫性を担保する。
    await PATCH(
      new Request("http://localhost/api/session", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: created.session.id, title: "After Rename" }),
      })
    );
    expect(getSession(created.session.id)?.title).toBe("After Rename");

    await DELETE(
      new Request("http://localhost/api/session", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: created.session.id }),
      })
    );
    expect(getSession(created.session.id)).toBeUndefined();
  });
});
