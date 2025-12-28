// @vitest-environment jsdom
import React, { act } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createRoot } from "react-dom/client";
import NewSessionModal from "@/components/NewSessionModal";
import ChatComposer from "@/app/session/[sessionId]/components/ChatComposer";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

const cleanup = async (root: ReturnType<typeof createRoot>, container: HTMLElement) => {
  await act(async () => {
    root.unmount();
  });
  container.remove();
};

describe("UI contrast classes", () => {
  beforeAll(() => {
    // Reactのact警告を抑え、UI更新の検証を安定させる。
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  afterAll(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = false;
  });

  it("uses accent contrast class on NewSessionModal trigger button", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<NewSessionModal />);
    });

    const openButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "新規セッション"
    ) as HTMLButtonElement;

    // 明るい背景でも可読性を確保するクラスが付与されていることを確認する。
    expect(openButton?.className).toContain("text-[var(--accent-contrast)]");

    await cleanup(root, container);
  });

  it("uses accent contrast class on ChatComposer submit button", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<ChatComposer onSend={vi.fn(async () => undefined)} />);
    });

    const sendButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "送信"
    ) as HTMLButtonElement;

    // 送信ボタンが対比色クラスを使っていることを確認する。
    expect(sendButton?.className).toContain("text-[var(--accent-contrast)]");

    await cleanup(root, container);
  });
});
