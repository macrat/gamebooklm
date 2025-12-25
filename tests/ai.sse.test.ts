import { describe, expect, it } from "vitest";
import { formatSseEvent } from "@/lib/ai/sse";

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
});
