// @vitest-environment jsdom
import React, { act } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createRoot } from "react-dom/client";
import NewSessionModal from "@/components/NewSessionModal";

const pushMock = vi.fn();
const refreshMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
    refresh: refreshMock,
  }),
}));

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

describe("NewSessionModal", () => {
  beforeAll(() => {
    // Reactのact警告を抑え、UI更新の検証を安定させる。
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    pushMock.mockClear();
    refreshMock.mockClear();
  });

  afterAll(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = false;
  });

  it("does not submit when title is empty", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<NewSessionModal />);
    });

    const openButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "新規セッション"
    ) as HTMLButtonElement;
    await act(async () => {
      openButton?.click();
    });

    const createButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "作成する"
    ) as HTMLButtonElement;
    await act(async () => {
      createButton?.click();
      await Promise.resolve();
    });

    // タイトル未入力の送信は無視されることを確認する。
    expect(fetchMock).not.toHaveBeenCalled();

    await cleanup(root, container);
  });

  it("resets form state after closing the modal", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({ session: { id: "session-1" } }),
      }))
    );

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<NewSessionModal />);
    });

    const openButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "新規セッション"
    ) as HTMLButtonElement;
    await act(async () => {
      openButton?.click();
    });

    const titleInput = container.querySelector(
      'input[placeholder="例: 霧の都アーカイブ"]'
    ) as HTMLInputElement;
    const introTextarea = container.querySelector("textarea") as HTMLTextAreaElement;
    await act(async () => {
      setNativeValue(titleInput, "閉じる前のタイトル");
      titleInput.dispatchEvent(new Event("input", { bubbles: true }));
      setNativeValue(introTextarea, "閉じる前の要望");
      introTextarea.dispatchEvent(new Event("input", { bubbles: true }));
    });

    const closeButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "閉じる"
    ) as HTMLButtonElement;
    await act(async () => {
      closeButton?.click();
    });

    await act(async () => {
      openButton?.click();
    });

    const reopenedTitleInput = container.querySelector(
      'input[placeholder="例: 霧の都アーカイブ"]'
    ) as HTMLInputElement;
    const reopenedIntroTextarea = container.querySelector(
      "textarea"
    ) as HTMLTextAreaElement;

    // モーダルを閉じた後は入力が初期化されることを確認する。
    expect(reopenedTitleInput.value).toBe("");
    expect(reopenedIntroTextarea.value).toBe("");

    await cleanup(root, container);
  });
});
