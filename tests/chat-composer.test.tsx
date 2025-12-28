// @vitest-environment jsdom
import React, { act } from "react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createRoot } from "react-dom/client";
import ChatComposer from "@/app/session/[sessionId]/components/ChatComposer";

const cleanup = async (root: ReturnType<typeof createRoot>, container: HTMLElement) => {
  await act(async () => {
    root.unmount();
  });
  container.remove();
};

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

describe("ChatComposer", () => {
  beforeAll(() => {
    // Reactのact警告を抑え、入力送信の検証を安定させる。
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  });

  afterAll(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = false;
  });

  it("submits input on send button", async () => {
    const onSend = vi.fn(async () => undefined);
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<ChatComposer onSend={onSend} />);
    });

    const textarea = container.querySelector("textarea") as HTMLTextAreaElement;
    await act(async () => {
      setNativeValue(textarea, " 行動する ");
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
    });

    const sendButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "送信"
    ) as HTMLButtonElement;
    await act(async () => {
      sendButton?.click();
      await Promise.resolve();
    });

    // 送信時にトリムされた内容が渡ることを確認し、空白混入を防ぐ。
    expect(onSend).toHaveBeenCalledWith("行動する");

    await cleanup(root, container);
  });

  it("ignores submit when disabled", async () => {
    const onSend = vi.fn(async () => undefined);
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<ChatComposer onSend={onSend} disabled />);
    });

    const textarea = container.querySelector("textarea") as HTMLTextAreaElement;
    await act(async () => {
      setNativeValue(textarea, "送信禁止");
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
    });

    const sendButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "送信中..."
    ) as HTMLButtonElement;
    await act(async () => {
      sendButton?.click();
      await Promise.resolve();
    });

    // 送信中は入力が送られないことを確認し、二重送信を防ぐ。
    expect(onSend).not.toHaveBeenCalled();

    await cleanup(root, container);
  });
});
