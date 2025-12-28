import { describe, expect, it } from "vitest";
import { createSession, getSession, listSessions } from "@/lib/db/queries";

describe("/api/session route", () => {
  it("returns session list on GET", async () => {
    const { GET } = await import("@/app/api/session/route");
    const session = createSession("List Sessions");

    // GETの一覧取得が正常に動き、作成済みセッションが含まれることを確認する。
    const response = await GET();
    const payload = (await response.json()) as { sessions: { id: string }[] };
    expect(payload.sessions.some((item) => item.id === session.id)).toBe(true);
  });

  it("returns 400 when PATCH payload is invalid", async () => {
    const { PATCH } = await import("@/app/api/session/route");

    // 必須パラメータ不足は400で拒否し、誤更新を防ぐ。
    const missingId = await PATCH(
      new Request("http://localhost/api/session", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "No ID" }),
      })
    );
    expect(missingId.status).toBe(400);

    const missingTitle = await PATCH(
      new Request("http://localhost/api/session", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: "session-1" }),
      })
    );
    expect(missingTitle.status).toBe(400);
  });

  it("renames a session via PATCH", async () => {
    const { PATCH } = await import("@/app/api/session/route");
    const session = createSession("Before Rename");

    const response = await PATCH(
      new Request("http://localhost/api/session", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: session.id, title: "After Rename" }),
      })
    );

    // 正常系ではセッション名が更新されることを確認する。
    expect(response.status).toBe(200);
    expect(getSession(session.id)?.title).toBe("After Rename");
  });

  it("returns 400 when DELETE payload is invalid", async () => {
    const { DELETE } = await import("@/app/api/session/route");

    // sessionId欠落時は削除を拒否して不整合を防ぐ。
    const response = await DELETE(
      new Request("http://localhost/api/session", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      })
    );
    expect(response.status).toBe(400);
  });

  it("deletes a session via DELETE", async () => {
    const { DELETE } = await import("@/app/api/session/route");
    const session = createSession("Delete Session");

    const response = await DELETE(
      new Request("http://localhost/api/session", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: session.id }),
      })
    );

    // 削除成功時にセッション一覧から消えることを確認する。
    expect(response.status).toBe(200);
    expect(getSession(session.id)).toBeUndefined();
    expect(listSessions().some((item) => item.id === session.id)).toBe(false);
  });
});
