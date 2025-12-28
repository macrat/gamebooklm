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

describe("StoryPanel success flows", () => {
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

  it("renders streamed tokens and final payload on success", async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(
          encoder.encode(
            [
              formatSseEvent(
                "status",
                JSON.stringify({ agent: "narrator", state: "start" })
              ),
              formatSseEvent("token", "星空"),
              formatSseEvent(
                "done",
                JSON.stringify({
                  generationId: 2,
                  userMessageId: 10,
                  assistantMessageId: 11,
                  message: "星空を見上げる。",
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
          sessionId="session-success"
          initialMessages={[]}
          currentGenerationId={1}
          intro={null}
        />
      );
    });

    const textarea = container.querySelector("textarea") as HTMLTextAreaElement;
    await act(async () => {
      setNativeValue(textarea, "星空を見上げる");
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
    });

    const sendButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "送信"
    ) as HTMLButtonElement;

    await act(async () => {
      sendButton?.click();
      await Promise.resolve();
    });

    // SSEトークンと確定メッセージが画面に反映されることを確認する。
    expect(container.textContent).toContain("星空を見上げる");
    expect(container.textContent).toContain("星空を見上げる。");

    await cleanup(root, container);
  });

  it("sends edit, delete, and rollback requests from UI actions", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      headers: new Headers(),
    }));
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal(
      "confirm",
      vi.fn(() => true)
    );

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <StoryPanel
          sessionId="session-actions"
          initialMessages={[
            {
              id: 100,
              session_id: "session-actions",
              generation_id: 3,
              role: "user",
              content: "初期メッセージ",
              created_at: new Date().toISOString(),
              edited_from_id: null,
            },
          ]}
          currentGenerationId={3}
          intro={{
            session_id: "session-actions",
            user_prompt: "導入",
            assistant_message: "イントロ本文",
            user_message_id: null,
            assistant_message_id: null,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          }}
        />
      );
    });

    const editButtons = Array.from(container.querySelectorAll("button")).filter(
      (button) => button.textContent === "編集"
    );
    const introEditButton = editButtons[0] as HTMLButtonElement;
    const messageEditButton = editButtons[1] as HTMLButtonElement;

    await act(async () => {
      introEditButton?.click();
    });
    const introArticle = introEditButton.closest("article") as HTMLElement;
    const introTextarea = introArticle?.querySelector("textarea") as HTMLTextAreaElement;
    await act(async () => {
      setNativeValue(introTextarea, "更新イントロ");
      introTextarea.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const saveButtons = Array.from(introArticle.querySelectorAll("button")).filter(
      (button) => button.textContent === "保存"
    );
    await act(async () => {
      saveButtons[0]?.click();
    });

    await act(async () => {
      messageEditButton?.click();
    });
    const messageArticle = messageEditButton.closest("article") as HTMLElement;
    const messageTextarea = messageArticle?.querySelector(
      "textarea"
    ) as HTMLTextAreaElement;
    await act(async () => {
      setNativeValue(messageTextarea, "編集後メッセージ");
      messageTextarea.dispatchEvent(new Event("input", { bubbles: true }));
    });
    const messageSaveButtons = Array.from(
      messageArticle.querySelectorAll("button")
    ).filter((button) => button.textContent === "保存");
    await act(async () => {
      messageSaveButtons[0]?.click();
    });

    const rollbackButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "ここまで巻き戻す"
    ) as HTMLButtonElement;
    await act(async () => {
      rollbackButton?.click();
    });

    const deleteButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "削除"
    ) as HTMLButtonElement;
    await act(async () => {
      deleteButton?.click();
    });

    const calls = fetchMock.mock.calls.map(([input, init]) => ({
      url: typeof input === "string" ? input : input.toString(),
      method: init?.method,
      body: init?.body ? JSON.parse(init.body as string) : null,
    }));

    // UI操作が期待通りのAPIに繋がることを確認し、編集/削除/巻き戻しの回帰を防ぐ。
    expect(calls).toEqual(
      expect.arrayContaining([
        {
          url: "/api/session/intro",
          method: "PATCH",
          body: { sessionId: "session-actions", message: "更新イントロ" },
        },
        {
          url: "/api/message",
          method: "PATCH",
          body: {
            sessionId: "session-actions",
            messageId: 100,
            content: "編集後メッセージ",
          },
        },
        {
          url: "/api/rollback",
          method: "POST",
          body: { sessionId: "session-actions", generationId: 3 },
        },
        {
          url: "/api/message",
          method: "DELETE",
          body: { sessionId: "session-actions", messageId: 100 },
        },
      ])
    );

    await cleanup(root, container);
  });
});
