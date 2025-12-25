import { describe, expect, it } from "vitest";
import { createGeneration, createSession, getSession } from "@/lib/db/queries";

describe("rollback api session guard", () => {
  it("rejects rolling back to a generation from another session", async () => {
    const { POST } = await import("@/app/api/rollback/route");
    const sessionA = createSession("Session A", null);
    const sessionB = createSession("Session B", null);
    const generationId = createGeneration(sessionA.id, "other-session");

    // 世代IDが別セッションの場合は巻き戻しが拒否されることを確認する。
    const response = await POST(
      new Request("http://localhost/api/rollback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: sessionB.id,
          generationId,
        }),
      })
    );

    expect(response.status).toBe(404);
    expect(getSession(sessionB.id)?.current_generation_id).toBe(
      sessionB.current_generation_id
    );
  });

  it("rolls back within the same session", async () => {
    const { POST } = await import("@/app/api/rollback/route");
    const session = createSession("Session", null);
    const generationId1 = createGeneration(session.id, "before");
    const generationId2 = createGeneration(session.id, "after");

    // 世代の巻き戻しで現在の世代IDが過去に戻ることを確認する。
    const response = await POST(
      new Request("http://localhost/api/rollback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: session.id,
          generationId: generationId1,
        }),
      })
    );

    expect(response.status).toBe(200);
    expect(getSession(session.id)?.current_generation_id).toBe(generationId1);
    expect(generationId2).not.toBe(generationId1);
  });
});
