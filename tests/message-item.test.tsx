// @vitest-environment jsdom
import React, { act } from "react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createRoot } from "react-dom/client";
import MessageItem from "@/app/session/[sessionId]/components/MessageItem";

const baseMessage = {
  id: 1,
  session_id: "session",
  generation_id: 2,
  role: "user" as const,
  content: "長いメッセージの内容を含めて確認の文言を作る。",
  created_at: new Date().toISOString(),
  edited_from_id: null,
};

const renderMessageItem = async (
  overrides?: Partial<React.ComponentProps<typeof MessageItem>>
) => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  const props = {
    message: baseMessage,
    onRollback: vi.fn(),
    onUpdate: vi.fn(),
    onDelete: vi.fn(),
    ...overrides,
  };
  await act(async () => {
    root.render(<MessageItem {...props} />);
  });
  return { container, root, props };
};

const cleanup = async (root: ReturnType<typeof createRoot>, container: HTMLElement) => {
  await act(async () => {
    root.unmount();
  });
  container.remove();
};

describe("MessageItem confirmation", () => {
  beforeAll(() => {
    // Reactのact警告を抑え、ユーザー操作の検証を安定させる。
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  });

  afterAll(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = false;
  });

  it("does not delete when confirmation is canceled", async () => {
    const { container, root, props } = await renderMessageItem();
    const originalConfirm = window.confirm;
    const confirmMock = vi.fn(() => false);
    // 確認ダイアログの結果を制御して、削除がブロックされることを検証する。
    // @ts-expect-error jsdomのconfirmを差し替えるために一時的に上書きする。
    window.confirm = confirmMock;

    const deleteButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "削除"
    ) as HTMLButtonElement;
    expect(deleteButton).toBeTruthy();
    await act(async () => {
      deleteButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(confirmMock).toHaveBeenCalled();
    expect(vi.mocked(props.onDelete)).not.toHaveBeenCalled();

    // @ts-expect-error originalConfirmの型に合わせて戻す。
    window.confirm = originalConfirm;
    await cleanup(root, container);
  });

  it("executes rollback when confirmation is accepted", async () => {
    const { container, root, props } = await renderMessageItem();
    const originalConfirm = window.confirm;
    const confirmMock = vi.fn(() => true);
    // 操作を許可した時だけロールバックが進むことを確認する。
    // @ts-expect-error jsdomのconfirmを差し替えるために一時的に上書きする。
    window.confirm = confirmMock;

    const rollbackButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "ここまで巻き戻す"
    ) as HTMLButtonElement;
    expect(rollbackButton).toBeTruthy();
    await act(async () => {
      rollbackButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(confirmMock).toHaveBeenCalled();
    expect(vi.mocked(props.onRollback)).toHaveBeenCalled();

    // @ts-expect-error originalConfirmの型に合わせて戻す。
    window.confirm = originalConfirm;
    await cleanup(root, container);
  });

  it("disables actions while busy", async () => {
    const { container, root } = await renderMessageItem({ isBusy: true });
    // 送信中は操作を無効化して誤操作を防げることを確認する。
    const buttons = Array.from(container.querySelectorAll("button"));
    for (const button of buttons) {
      expect(button.disabled).toBe(true);
    }
    await cleanup(root, container);
  });

  it("hides rollback and delete buttons when disabled", async () => {
    const { container, root } = await renderMessageItem({
      allowRollback: false,
      allowDelete: false,
    });
    // イントロのように巻き戻し不可のメッセージでは操作ボタンを隠す。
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
