// @vitest-environment jsdom
import React, { act } from "react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createRoot } from "react-dom/client";
import SessionList from "@/components/SessionList";

vi.mock("@/components/SessionCard", () => ({
  default: ({ session }: { session: { id: string; title: string } }) => (
    <div data-testid="session-card">{session.title}</div>
  ),
}));

const cleanup = async (root: ReturnType<typeof createRoot>, container: HTMLElement) => {
  await act(async () => {
    root.unmount();
  });
  container.remove();
};

describe("SessionList", () => {
  beforeAll(() => {
    // Reactのact警告を抑え、UIの切り替えを安定して検証する。
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  });

  afterAll(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = false;
  });

  it("renders empty state when there are no sessions", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<SessionList sessions={[]} />);
    });

    // 空状態の案内文が表示され、最初の導線が失われないことを確認する。
    expect(container.textContent).toContain("まだセッションがありません。");

    await cleanup(root, container);
  });

  it("renders session cards when sessions exist", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <SessionList
          sessions={[
            {
              id: "s1",
              title: "冒険",
              created_at: new Date().toISOString(),
              current_generation_id: 1,
              intro_message_id: null,
            },
            {
              id: "s2",
              title: "探索",
              created_at: new Date().toISOString(),
              current_generation_id: 1,
              intro_message_id: null,
            },
          ]}
        />
      );
    });

    // 一覧表示で各セッションが描画されることを確認し、カードが欠けない前提を守る。
    expect(container.querySelectorAll('[data-testid="session-card"]')).toHaveLength(2);
    expect(container.textContent).toContain("冒険");
    expect(container.textContent).toContain("探索");

    await cleanup(root, container);
  });
});
