// @vitest-environment jsdom
import React, { act } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createRoot } from "react-dom/client";
import WorldPanel from "@/app/session/[sessionId]/components/WorldPanel";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

const baseProps = {
  sessionId: "session",
  entities: [],
  relations: [],
  tasks: [],
  scene: null,
};

const renderWorldPanel = async (
  overrides?: Partial<React.ComponentProps<typeof WorldPanel>>
) => {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  await act(async () => {
    root.render(<WorldPanel {...{ ...baseProps, ...overrides }} />);
  });
  return { container, root };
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

describe("WorldPanel empty states", () => {
  beforeAll(() => {
    // Reactのact警告を抑え、描画結果の検証を安定させる。
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  afterAll(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = false;
  });

  it("shows guidance when there are no entities", async () => {
    const { container, root } = await renderWorldPanel();

    expect(container.textContent).toContain("まだEntityがありません。");
    expect(container.textContent).toContain(
      "Entityがありません。左のフォームで追加すると詳細が表示されます。"
    );

    await cleanup(root, container);
  });

  it("disables relation creation when entities are fewer than two", async () => {
    const { container, root } = await renderWorldPanel({
      entities: [
        {
          uuid: "entity-1",
          name: "孤独な旅人",
          observations: [],
          relations: [],
        },
      ],
    });

    expect(container.textContent).toContain(
      "Relationの作成にはEntityが2件以上必要です。"
    );

    const fromSelect = container.querySelector(
      'select[aria-label="From"]'
    ) as HTMLSelectElement;
    const toSelect = container.querySelector(
      'select[aria-label="To"]'
    ) as HTMLSelectElement;
    const relationButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "Relation追加"
    ) as HTMLButtonElement;

    expect(fromSelect.disabled).toBe(true);
    expect(toSelect.disabled).toBe(true);
    expect(relationButton.disabled).toBe(true);

    await cleanup(root, container);
  });

  it("enables relation creation when there are enough entities", async () => {
    const { container, root } = await renderWorldPanel({
      entities: [
        {
          uuid: "entity-1",
          name: "王都",
          observations: [],
          relations: [],
        },
        {
          uuid: "entity-2",
          name: "騎士団",
          observations: [],
          relations: [],
        },
      ],
    });

    expect(container.textContent).toContain("まだRelationがありません。");
    expect(container.textContent).not.toContain(
      "Relationの作成にはEntityが2件以上必要です。"
    );

    const relationButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "Relation追加"
    ) as HTMLButtonElement;
    expect(relationButton.disabled).toBe(false);

    await cleanup(root, container);
  });

  it("shows working status while a request is in flight", async () => {
    let resolveFetch: (value: Response) => void = () => undefined;
    const deferred = new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(() => deferred)
    );

    const { container, root } = await renderWorldPanel();

    const nameInput = container.querySelector(
      'input[placeholder="Entity名"]'
    ) as HTMLInputElement;
    const addButton = Array.from(container.querySelectorAll("button")).find(
      (button) => button.textContent === "追加"
    ) as HTMLButtonElement;

    await act(async () => {
      setNativeValue(nameInput, "新規Entity");
      nameInput.dispatchEvent(new Event("input", { bubbles: true }));
      nameInput.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await act(async () => {
      addButton?.click();
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(container.textContent).toContain("更新中...");
    expect(addButton.disabled).toBe(true);

    await act(async () => {
      resolveFetch({
        json: async () => ({}),
      } as Response);
    });

    await cleanup(root, container);
  });
});
