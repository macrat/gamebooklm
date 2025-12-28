import { beforeEach, describe, expect, it, vi } from "vitest";
import { createSseParser, type SseEvent } from "@/lib/ai/sse";
import { runArchivist } from "@/lib/agents/archivist";
import { streamGenerateWithModel } from "@/lib/ai/client";
import { createSession, listMessages } from "@/lib/db/queries";

vi.mock("@/lib/ai/client", () => ({
  streamGenerateWithModel: vi.fn(),
}));

vi.mock("@/lib/agents/archivist", () => ({
  runArchivist: vi.fn(async () => undefined),
}));

const createChunkStream = (chunks: string[]) =>
  (async function* () {
    for (const chunk of chunks) {
      yield chunk;
    }
  })();

const readSseEvents = async (response: Response): Promise<SseEvent[]> => {
  const reader = response.body?.getReader();
  if (!reader) return [];

  const decoder = new TextDecoder();
  const parse = createSseParser();
  const events: SseEvent[] = [];

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (value) {
      events.push(...parse(decoder.decode(value, { stream: true })));
    }
  }

  return events;
};

describe("/api/chat route", () => {
  beforeEach(() => {
    vi.mocked(runArchivist).mockResolvedValue(undefined);
  });

  it("streams narrator tokens and completes with done payload", async () => {
    const { POST } = await import("@/app/api/chat/route");
    const session = createSession("Stream Session");
    vi.mocked(streamGenerateWithModel).mockImplementation(() =>
      createChunkStream(["旅", "が始まる"])
    );

    // SSE経路でトークンが順番に届き、最後に保存結果が返ることを確認する。
    const response = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify({
          sessionId: session.id,
          message: "物語を開始する",
        }),
      })
    );

    const events = await readSseEvents(response);
    expect(events.map((event) => event.event)).toEqual([
      "status",
      "token",
      "token",
      "status",
      "status",
      "status",
      "done",
    ]);

    const done = events.find((event) => event.event === "done");
    expect(done).toBeDefined();
    const payload = JSON.parse(done?.data ?? "{}") as {
      generationId: number;
      message: string;
    };
    expect(payload.message).toBe("旅が始まる");

    const stored = listMessages(session.id, payload.generationId);
    expect(stored).toHaveLength(2);
    expect(stored[0].content).toBe("物語を開始する");
    expect(stored[1].content).toBe("旅が始まる");
  });

  it("returns 400 for missing payload", async () => {
    const { POST } = await import("@/app/api/chat/route");

    const response = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: "missing" }),
      })
    );

    // 不正なリクエストは即座に拒否し、SSE処理へ進まないことを保証する。
    expect(response.status).toBe(400);
  });

  it("returns 404 when session does not exist", async () => {
    const { POST } = await import("@/app/api/chat/route");

    const response = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: "unknown",
          message: "まだ存在しないセッション",
        }),
      })
    );

    // 存在しないセッションに対して世代を進めないよう404で止める。
    expect(response.status).toBe(404);
  });

  it("streams SSE responses even without Accept header", async () => {
    const { POST } = await import("@/app/api/chat/route");
    const session = createSession("No Accept Header");
    vi.mocked(streamGenerateWithModel).mockImplementation(() =>
      createChunkStream(["欠けた", "ヘッダー"])
    );

    // SSE専用APIとして扱うため、Accept未指定でもストリームで返すことを確認する。
    const response = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: session.id,
          message: "ヘッダーなし",
        }),
      })
    );

    expect(response.headers.get("Content-Type")).toContain("text/event-stream");
    const events = await readSseEvents(response);
    expect(events.some((event) => event.event === "done")).toBe(true);
  });

  it("emits an error event when stream generation fails", async () => {
    const { POST } = await import("@/app/api/chat/route");
    const session = createSession("Stream Error");
    vi.mocked(streamGenerateWithModel).mockImplementation(async function* () {
      throw new Error("stream failed");
    });

    // Narratorのストリーム異常はSSEのerrorイベントで通知される必要がある。
    const response = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify({
          sessionId: session.id,
          message: "失敗テスト",
        }),
      })
    );

    const events = await readSseEvents(response);
    expect(events.map((event) => event.event)).toEqual(["status", "error"]);
    expect(events[1]?.data).toBe("stream failed");
  });

  it("emits an error event when archivist fails but still completes", async () => {
    const { POST } = await import("@/app/api/chat/route");
    const session = createSession("Archivist Error");
    vi.mocked(streamGenerateWithModel).mockImplementation(() =>
      createChunkStream(["記録", "される"])
    );
    vi.mocked(runArchivist).mockRejectedValueOnce(new Error("archivist failed"));

    // Archivistが失敗してもストーリー自体は確定させるため、errorとdoneを両方送る。
    const response = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify({
          sessionId: session.id,
          message: "記録が失敗する",
        }),
      })
    );

    const events = await readSseEvents(response);
    expect(events.map((event) => event.event)).toEqual([
      "status",
      "token",
      "token",
      "status",
      "status",
      "error",
      "done",
    ]);
    expect(events.find((event) => event.event === "error")?.data).toBe(
      "archivist failed"
    );
  });

  it("passes fallback text to archivist when narrator response is empty", async () => {
    const { POST } = await import("@/app/api/chat/route");
    const session = createSession("Empty Narrator Response");
    vi.mocked(streamGenerateWithModel).mockImplementation(() => createChunkStream([]));

    // 空応答時でも表示内容とArchivistの記録内容が一致することを確認する。
    const response = await POST(
      new Request("http://localhost/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify({
          sessionId: session.id,
          message: "沈黙",
        }),
      })
    );

    const events = await readSseEvents(response);
    const done = events.find((event) => event.event === "done");
    const payload = JSON.parse(done?.data ?? "{}") as { generationId: number };

    expect(vi.mocked(runArchivist)).toHaveBeenCalledWith(
      session.id,
      payload.generationId,
      [
        { role: "user", content: "沈黙" },
        { role: "assistant", content: "LLMの応答がありませんでした。" },
      ]
    );
  });
});
