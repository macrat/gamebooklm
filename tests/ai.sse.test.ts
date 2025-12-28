import { describe, expect, it } from "vitest";
import { createSseParser, formatSseEvent } from "@/lib/ai/sse";

describe("SSE event formatting", () => {
  it("formats a single-line event payload", () => {
    // SSEの基本フォーマットはeventとdataの2行で構成される。
    const payload = formatSseEvent("token", "hello");
    expect(payload).toBe("event: token\ndata: hello\n\n");
  });

  it("formats multi-line data into multiple data rows", () => {
    // data行は改行ごとに分割することでクライアント側の復元を容易にする。
    const payload = formatSseEvent("status", "line1\nline2");
    expect(payload).toBe("event: status\ndata: line1\ndata: line2\n\n");
  });

  it("keeps an empty data row for done events", () => {
    const payload = formatSseEvent("done");
    expect(payload).toBe("event: done\ndata: \n\n");
  });

  it("parses streamed chunks into events", () => {
    const parse = createSseParser();
    const events: Array<{ event: string; data: string }> = [];

    // 断片的に受け取ったSSEテキストからイベントを復元できることを確認する。
    events.push(...parse("event: token\ndata: hel"));
    events.push(...parse("lo\n\nevent: done\ndata: \n\n"));

    expect(events).toEqual([
      { event: "token", data: "hello" },
      { event: "done", data: "" },
    ]);
  });

  it("keeps leading spaces beyond the first after data colon", () => {
    const parse = createSseParser();

    // data: の直後のスペース1つだけ除去し、それ以降の空白は維持する。
    const events = parse("event: token\ndata:   hello\n\n");
    expect(events).toEqual([{ event: "token", data: "  hello" }]);
  });
});
