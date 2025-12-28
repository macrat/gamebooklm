// @vitest-environment jsdom
import React, { act } from "react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createRoot } from "react-dom/client";
import SessionShell from "@/app/session/[sessionId]/components/SessionShell";

vi.mock("@/app/session/[sessionId]/components/StoryPanel", () => ({
  default: () => <div data-testid="story-panel">Story</div>,
}));

vi.mock("@/app/session/[sessionId]/components/WorldPanel", () => ({
  default: () => <div data-testid="world-panel">World</div>,
}));

const cleanup = async (root: ReturnType<typeof createRoot>, container: HTMLElement) => {
  await act(async () => {
    root.unmount();
  });
  container.remove();
};

describe("SessionShell tab switching", () => {
  beforeAll(() => {
    // Reactのact警告を抑え、タブ切り替えの検証を安定させる。
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  });

  afterAll(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = false;
  });

  it("switches between story and world panels", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <SessionShell
          session={{
            id: "session-1",
            title: "冒険記録",
            created_at: new Date().toISOString(),
            current_generation_id: 1,
            intro_message_id: null,
          }}
          messages={[]}
          intro={null}
          entities={[]}
          relations={[]}
          tasks={[]}
          scene={null}
        />
      );
    });

    // 初期表示はストーリータブで始まり、誤操作が起きないことを確認する。
    expect(container.querySelector('[data-testid="story-panel"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="world-panel"]')).toBeFalsy();

    const worldButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "ワールド"
    ) as HTMLButtonElement;
    await act(async () => {
      worldButton?.click();
    });

    // ワールドタブへ切り替えたら表示が切り替わることを確認する。
    expect(container.querySelector('[data-testid="world-panel"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="story-panel"]')).toBeFalsy();

    const storyButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "ストーリー"
    ) as HTMLButtonElement;
    await act(async () => {
      storyButton?.click();
    });

    expect(container.querySelector('[data-testid="story-panel"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="world-panel"]')).toBeFalsy();

    await cleanup(root, container);
  });
});
