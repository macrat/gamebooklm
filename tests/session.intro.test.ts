import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createSession,
  getSession,
  getSessionIntro,
  listSessions,
  listMessages,
} from "@/lib/db/queries";

vi.mock("@/lib/agents/narrator", () => ({
  runNarratorIntro: vi.fn(async () => "夜の街に霧が立ちこめ、物語が始まる。"),
}));

vi.mock("@/lib/agents/archivist", () => ({
  runArchivist: vi.fn(async () => undefined),
}));

describe("session intro", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("stores narrator-generated intro outside the message history", async () => {
    const { POST } = await import("@/app/api/session/route");
    const { runNarratorIntro } = await import("@/lib/agents/narrator");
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
    const payload = (await response.json()) as { session: { id: string } };
    const sessionId = payload.session.id;
    const stored = getSession(sessionId);
    const sessionIntro = getSessionIntro(sessionId);
    expect(sessionIntro?.assistant_message).toBe("夜の街に霧が立ちこめ、物語が始まる。");
    expect(sessionIntro?.assistant_message).not.toBe(intro);
    expect(sessionIntro?.user_prompt).toBe(intro);

    const messages = listMessages(sessionId, stored?.current_generation_id ?? 0);
    expect(messages.length).toBe(0);
    // 初回導入だけ専用プロンプトが適用されるよう、専用関数が呼ばれることを確認する。
    expect(vi.mocked(runNarratorIntro)).toHaveBeenCalledWith(
      sessionId,
      stored?.current_generation_id ?? 0,
      intro
    );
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

  it("updates intro narration via API route", async () => {
    const { POST } = await import("@/app/api/session/route");
    const { PATCH } = await import("@/app/api/session/intro/route");
    const intro = "侍として旅に出る。";

    const createResponse = await POST(
      new Request("http://localhost/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Intro Update", intro }),
      })
    );
    const created = (await createResponse.json()) as { session: { id: string } };

    await PATCH(
      new Request("http://localhost/api/session/intro", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: created.session.id,
          message: "風の街道で物語が始まる。",
        }),
      })
    );

    const sessionIntro = getSessionIntro(created.session.id);
    expect(sessionIntro?.assistant_message).toBe("風の街道で物語が始まる。");
    expect(sessionIntro?.user_prompt).toBe(intro);
  });

  it("rejects intro updates with invalid payloads", async () => {
    const { PATCH } = await import("@/app/api/session/intro/route");

    const response = await PATCH(
      new Request("http://localhost/api/session/intro", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: "missing", message: "   " }),
      })
    );

    expect(response.status).toBe(400);
  });

  it("returns 404 when intro update targets unknown session", async () => {
    const { PATCH } = await import("@/app/api/session/intro/route");

    const response = await PATCH(
      new Request("http://localhost/api/session/intro", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: "unknown-session",
          message: "導入文を更新する",
        }),
      })
    );

    expect(response.status).toBe(404);
  });

  it("returns 404 when intro is missing", async () => {
    const { PATCH } = await import("@/app/api/session/intro/route");
    const session = createSession("No Intro Session");

    const response = await PATCH(
      new Request("http://localhost/api/session/intro", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: session.id,
          message: "後からイントロを追加する",
        }),
      })
    );

    expect(response.status).toBe(404);
  });

  it("rejects session creation when narrator intro throws", async () => {
    const { POST } = await import("@/app/api/session/route");
    const { runNarratorIntro } = await import("@/lib/agents/narrator");
    const { runArchivist } = await import("@/lib/agents/archivist");

    vi.mocked(runNarratorIntro).mockRejectedValueOnce(new Error("LLM failed"));
    const response = await POST(
      new Request("http://localhost/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Intro Error", intro: "導入" }),
      })
    );

    // 導入生成が失敗した場合はセッションを残さずエラーを返す。
    expect(response.status).toBe(500);
    const payload = (await response.json()) as { error: string };
    expect(payload.error).toBe("LLM failed");
    expect(listSessions().some((session) => session.title === "Intro Error")).toBe(false);
    expect(vi.mocked(runArchivist)).not.toHaveBeenCalled();
  });

  it("rejects session creation when narrator intro is empty", async () => {
    const { POST } = await import("@/app/api/session/route");
    const { runNarratorIntro } = await import("@/lib/agents/narrator");
    const { runArchivist } = await import("@/lib/agents/archivist");

    vi.mocked(runNarratorIntro).mockResolvedValueOnce("");
    const response = await POST(
      new Request("http://localhost/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Intro Empty", intro: "導入" }),
      })
    );

    // 空応答時は破損したセッションを作らずエラーで止める。
    expect(response.status).toBe(500);
    const payload = (await response.json()) as { error: string };
    expect(payload.error).toBe("LLMの応答がありませんでした。");
    expect(listSessions().some((session) => session.title === "Intro Empty")).toBe(false);
    expect(vi.mocked(runArchivist)).not.toHaveBeenCalled();
  });

  it("rejects session creation when archivist fails", async () => {
    const { POST } = await import("@/app/api/session/route");
    const { runNarratorIntro } = await import("@/lib/agents/narrator");
    const { runArchivist } = await import("@/lib/agents/archivist");

    vi.mocked(runNarratorIntro).mockResolvedValueOnce("導入生成");
    vi.mocked(runArchivist).mockRejectedValueOnce(new Error("Archivist failed"));
    const response = await POST(
      new Request("http://localhost/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Intro Archivist Error", intro: "導入" }),
      })
    );

    // Archivist失敗時もセッションを残さずにエラーで停止する。
    expect(response.status).toBe(500);
    const payload = (await response.json()) as { error: string };
    expect(payload.error).toBe("Archivist failed");
    expect(
      listSessions().some((session) => session.title === "Intro Archivist Error")
    ).toBe(false);
  });
});
