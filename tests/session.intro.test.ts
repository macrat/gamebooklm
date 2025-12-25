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
    const { createSessionAction } = await import("@/app/actions/session");
    const intro = "探偵として事件に挑む。";

    const session = await createSessionAction("Test Session", intro);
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
});
