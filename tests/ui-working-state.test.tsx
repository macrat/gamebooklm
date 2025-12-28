// @vitest-environment jsdom
import React, { act } from "react";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { createRoot } from "react-dom/client";
import NewSessionModal from "@/components/NewSessionModal";
import SessionCard from "@/components/SessionCard";
import ChatComposer from "@/app/session/[sessionId]/components/ChatComposer";

const pushMock = vi.fn();
const refreshMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
    refresh: refreshMock,
  }),
}));

const createDeferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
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

const cleanup = async (root: ReturnType<typeof createRoot>, container: HTMLElement) => {
  await act(async () => {
    root.unmount();
  });
  container.remove();
};

describe("working state UI", () => {
  beforeEach(() => {
    pushMock.mockClear();
    refreshMock.mockClear();
  });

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

  it("shows working state in NewSessionModal while creating", async () => {
    const deferred = createDeferred<Response>();
    vi.stubGlobal(
      "fetch",
      vi.fn(() => deferred.promise)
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
    await act(async () => {
      setNativeValue(titleInput, "テストセッション");
      titleInput.dispatchEvent(new Event("input", { bubbles: true }));
      titleInput.dispatchEvent(new Event("change", { bubbles: true }));
    });

    const createButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "作成する"
    ) as HTMLButtonElement;
    expect(createButton).toBeTruthy();
    await act(async () => {
      createButton?.click();
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(container.textContent).toContain("作成中...");
    expect(titleInput.disabled).toBe(true);

    await act(async () => {
      deferred.resolve({
        json: async () => ({ session: { id: "session-1" } }),
      } as Response);
    });

    await cleanup(root, container);
  });

  it("shows API error detail in NewSessionModal when session creation fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        json: async () => ({ error: "XAI_API_KEY is not configured" }),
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
    await act(async () => {
      setNativeValue(titleInput, "エラー確認");
      titleInput.dispatchEvent(new Event("input", { bubbles: true }));
      titleInput.dispatchEvent(new Event("change", { bubbles: true }));
    });

    const createButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "作成する"
    ) as HTMLButtonElement;
    await act(async () => {
      createButton?.click();
      await Promise.resolve();
    });

    // APIが返す詳細エラーがモーダル内に表示されることを確認する。
    expect(container.textContent).toContain("XAI_API_KEY is not configured");
    expect(pushMock).not.toHaveBeenCalled();

    await cleanup(root, container);
  });

  it("shows working state in SessionCard during rename", async () => {
    const deferred = createDeferred<Response>();
    vi.stubGlobal(
      "fetch",
      vi.fn(() => deferred.promise)
    );

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <SessionCard
          session={{
            id: "session-1",
            title: "古いタイトル",
            created_at: new Date().toISOString(),
            current_generation_id: 1,
            intro_message_id: null,
          }}
        />
      );
    });

    const renameButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "リネーム"
    ) as HTMLButtonElement;
    await act(async () => {
      renameButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    const input = container.querySelector('input[placeholder="セッション名"]') as
      | HTMLInputElement
      | undefined;
    await act(async () => {
      if (input) {
        setNativeValue(input, "新しいタイトル");
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });

    const saveButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "保存"
    ) as HTMLButtonElement;
    await act(async () => {
      saveButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(container.textContent).toContain("保存中...");
    expect(saveButton.disabled).toBe(true);

    await act(async () => {
      deferred.resolve({
        json: async () => ({}),
      } as Response);
    });

    await cleanup(root, container);
  });

  it("shows working state in SessionCard during delete", async () => {
    const deferred = createDeferred<Response>();
    vi.stubGlobal(
      "fetch",
      vi.fn(() => deferred.promise)
    );
    const originalConfirm = window.confirm;
    const confirmMock = vi.fn(() => true);
    // 削除確認を通すためにconfirmをモックする。
    // @ts-expect-error jsdomのconfirmを差し替える。
    window.confirm = confirmMock;

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <SessionCard
          session={{
            id: "session-2",
            title: "削除対象",
            created_at: new Date().toISOString(),
            current_generation_id: 1,
            intro_message_id: null,
          }}
        />
      );
    });

    const deleteButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "削除"
    ) as HTMLButtonElement;
    await act(async () => {
      deleteButton?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(container.textContent).toContain("削除中...");
    expect(deleteButton.disabled).toBe(true);

    await act(async () => {
      deferred.resolve({
        json: async () => ({}),
      } as Response);
    });

    // @ts-expect-error originalConfirmの型に合わせて戻す。
    window.confirm = originalConfirm;
    await cleanup(root, container);
  });

  it("shows sending state in ChatComposer", async () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(<ChatComposer onSend={vi.fn()} disabled />);
    });

    expect(container.textContent).toContain("送信中...");

    await cleanup(root, container);
  });
});
