// @vitest-environment jsdom
import React, { act } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createRoot } from "react-dom/client";
import SessionCard from "@/components/SessionCard";

const refreshMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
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

describe("SessionCard", () => {
  beforeAll(() => {
    // Reactのact警告を抑え、UI更新の検証を安定させる。
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    refreshMock.mockClear();
  });

  afterAll(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = false;
  });

  it("does not submit rename when title is empty", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      headers: new Headers(),
    }));
    vi.stubGlobal("fetch", fetchMock);

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <SessionCard
          session={{
            id: "session-empty-rename",
            title: "元のタイトル",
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
      renameButton?.click();
    });

    const input = container.querySelector('input[placeholder="セッション名"]') as
      | HTMLInputElement
      | undefined;
    await act(async () => {
      if (input) {
        setNativeValue(input, "   ");
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });

    const saveButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "保存"
    ) as HTMLButtonElement;
    await act(async () => {
      saveButton?.click();
      await Promise.resolve();
    });

    // 空タイトルの保存は無視され、API呼び出しが行われないことを確認する。
    expect(fetchMock).not.toHaveBeenCalled();
    expect(container.querySelector('input[placeholder="セッション名"]')).toBeTruthy();

    await cleanup(root, container);
  });

  it("does not delete when confirmation is canceled", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      headers: new Headers(),
    }));
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal(
      "confirm",
      vi.fn(() => false)
    );

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <SessionCard
          session={{
            id: "session-cancel-delete",
            title: "削除確認",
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
      deleteButton?.click();
      await Promise.resolve();
    });

    // 削除確認をキャンセルした場合はAPI呼び出しを行わない。
    expect(fetchMock).not.toHaveBeenCalled();

    await cleanup(root, container);
  });

  it("exits rename mode after successful rename", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        headers: new Headers(),
      }))
    );

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = createRoot(container);

    await act(async () => {
      root.render(
        <SessionCard
          session={{
            id: "session-success-rename",
            title: "リネーム前",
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
      renameButton?.click();
    });

    const input = container.querySelector('input[placeholder="セッション名"]') as
      | HTMLInputElement
      | undefined;
    await act(async () => {
      if (input) {
        setNativeValue(input, "更新後");
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }
    });

    const saveButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "保存"
    ) as HTMLButtonElement;
    await act(async () => {
      saveButton?.click();
      await Promise.resolve();
    });

    // 保存成功後は編集モードが解除されることを確認する。
    expect(container.querySelector('input[placeholder="セッション名"]')).toBeNull();

    await cleanup(root, container);
  });
});
