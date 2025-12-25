import { describe, expect, it, vi } from "vitest";
import { getSession, listMessages } from "@/lib/db/queries";

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/lib/agents/narrator", () => ({
  runNarrator: vi.fn(async () => "夜の街に霧が立ちこめ、物語が始まる。"),
}));

describe("session intro", () => {
  it("stores narrator-generated intro instead of raw user input", async () => {
    const { createSession } = await import("@/app/actions/session");
    const intro = "探偵として事件に挑む。";

    const session = await createSession("Test Session", intro);
    const stored = getSession(session.id);
    expect(stored?.intro_message_id).toBe(session.intro_message_id);

    const messages = listMessages(session.id, session.current_generation_id);
    const userMessage = messages.find((msg) => msg.role === "user");
    const assistantMessage = messages.find((msg) => msg.role === "assistant");

    expect(userMessage?.content).toBe(intro);
    expect(assistantMessage?.content).toBe(
      "夜の街に霧が立ちこめ、物語が始まる。"
    );
    expect(assistantMessage?.content).not.toBe(intro);
  });

  it("renames and deletes sessions via server actions", async () => {
    const { createSession, renameSession, deleteSession } = await import(
      "@/app/actions/session"
    );

    const session = await createSession("Before Rename");
    // セッション名の変更と削除が同じ経路で行えることを確認し、UI操作の一貫性を担保する。
    await renameSession(session.id, "After Rename");
    expect(getSession(session.id)?.title).toBe("After Rename");

    await deleteSession(session.id);
    expect(getSession(session.id)).toBeUndefined();
  });
});
