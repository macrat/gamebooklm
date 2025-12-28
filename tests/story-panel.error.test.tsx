// @vitest-environment jsdom
import React, { act } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createRoot } from "react-dom/client";
import StoryPanel from "@/app/session/[sessionId]/components/StoryPanel";
import { formatSseEvent } from "@/lib/ai/sse";

const setNativeValue = (
  element: HTMLInputElement | HTMLTextAreaElement,
  value: string
) => {
  const prototype = Object.getPrototypeOf(element);
  const descriptor = Object.getOwnPropertyDescriptor(prototype, "value");
  if (descriptor?.set) {
    descriptor.set.call(element, value);
  } else {
    element.value = value;
  }
};

const cleanup = async (root: ReturnType<typeof createRoot>, container: HTMLElement) => {
  await act(async () => {
    root.unmount();
  });
  container.remove();
};

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    refresh: vi.fn(),
  }),
}));

describe("StoryPanel error handling", () => {
  const originalScrollIntoView = Element.prototype.scrollIntoView;

  beforeAll(() => {
    // Reactのact警告を抑え、UI更新の検証を安定させる。
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    // jsdomに無いscrollIntoViewを補い、スクロール処理でテストが落ちるのを防ぐ。
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  afterAll(() => {
    Element.prototype.scrollIntoView = originalScrollIntoView;
    globalThis.IS_REACT_ACT_ENVIRONMENT = false;
  });

  it("removes pending messages on HTTP error response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        headers: new Headers(),
      }))
    );

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <StoryPanel
          sessionId="session-1"
          initialMessages={[]}
          currentGenerationId={1}
          intro={null}
        />
      );
    });

    const textarea = container.querySelector("textarea") as HTMLTextAreaElement;
    await act(async () => {
      setNativeValue(textarea, "送信テスト");
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
    });

    const sendButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "送信"
    ) as HTMLButtonElement;

    await act(async () => {
      sendButton?.click();
      await Promise.resolve();
    });

    const status = container.querySelector('[data-testid="agent-status"]');
    expect(status?.textContent).toContain("送信エラー");
    expect(container.querySelectorAll("article").length).toBe(0);

    await cleanup(root, container);
  });

  it("removes pending messages on SSE error event", async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(formatSseEvent("error", "通信失敗")));
        controller.close();
      },
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        headers: new Headers({ "content-type": "text/event-stream" }),
        body: stream,
      }))
    );

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <StoryPanel
          sessionId="session-2"
          initialMessages={[]}
          currentGenerationId={1}
          intro={null}
        />
      );
    });

    const textarea = container.querySelector("textarea") as HTMLTextAreaElement;
    await act(async () => {
      setNativeValue(textarea, "SSEテスト");
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
    });

    const sendButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "送信"
    ) as HTMLButtonElement;

    await act(async () => {
      sendButton?.click();
      await Promise.resolve();
    });

    const status = container.querySelector('[data-testid="agent-status"]');
    expect(status?.textContent).toContain("エラー: 通信失敗");
    expect(container.querySelectorAll("article").length).toBe(0);

    await cleanup(root, container);
  });

  it("keeps pending messages when error is followed by done", async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(
          encoder.encode(
            [
              formatSseEvent("error", "Archivist失敗"),
              formatSseEvent(
                "done",
                JSON.stringify({
                  generationId: 3,
                  userMessageId: 20,
                  assistantMessageId: 21,
                  message: "記録は失敗したが物語は続く。",
                })
              ),
            ].join("")
          )
        );
        controller.close();
      },
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        headers: new Headers({ "content-type": "text/event-stream" }),
        body: stream,
      }))
    );

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <StoryPanel
          sessionId="session-2-error-then-done"
          initialMessages={[]}
          currentGenerationId={1}
          intro={null}
        />
      );
    });

    const textarea = container.querySelector("textarea") as HTMLTextAreaElement;
    await act(async () => {
      setNativeValue(textarea, "後続イベント確認");
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
    });

    const sendButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "送信"
    ) as HTMLButtonElement;

    await act(async () => {
      sendButton?.click();
      await Promise.resolve();
    });

    // Archivist失敗の通知があっても、doneが来た場合は確定メッセージを残す。
    const status = container.querySelector('[data-testid="agent-status"]');
    expect(status?.textContent).toContain("エラー: Archivist失敗");
    expect(container.querySelectorAll("article").length).toBe(2);
    expect(container.textContent).toContain("記録は失敗したが物語は続く。");

    await cleanup(root, container);
  });

  it("renders intro without rollback or delete actions", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <StoryPanel
          sessionId="session-3"
          initialMessages={[]}
          currentGenerationId={1}
          intro={{
            session_id: "session-3",
            user_prompt: "夜の街で始めたい。",
            assistant_message: "霧の街角で物語が始まる。",
            user_message_id: null,
            assistant_message_id: null,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }}
        />
      );
    });

    // イントロ本文が表示され、巻き戻しや削除操作が含まれないことを確認する。
    expect(container.textContent).toContain("霧の街角で物語が始まる。");
    const rollbackButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "ここまで巻き戻す"
    );
    const deleteButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "削除"
    );
    expect(rollbackButton).toBeUndefined();
    expect(deleteButton).toBeUndefined();

    await cleanup(root, container);
  });
});
