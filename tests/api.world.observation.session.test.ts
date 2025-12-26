import { describe, expect, it } from "vitest";

describe("world observation api session guard", () => {
  it("returns 404 when adding observations with missing session", async () => {
    const { POST } = await import("@/app/api/world/observation/route");

    // セッションが存在しない場合は観察の追加を受け付けず、404で返す。
    const response = await POST(
      new Request("http://localhost/api/world/observation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: "missing-session",
          entityUuid: "missing-entity",
          observations: ["未登録の観察"],
        }),
      })
    );

    expect(response.status).toBe(404);
  });

  it("returns 404 when updating observations with missing session", async () => {
    const { PATCH } = await import("@/app/api/world/observation/route");

    // セッション不存在の更新は世代を進めずに404を返すべきである。
    const response = await PATCH(
      new Request("http://localhost/api/world/observation", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: "missing-session",
          updates: [{ id: 999, content: "更新不可" }],
        }),
      })
    );

    expect(response.status).toBe(404);
  });

  it("returns 404 when deleting observations with missing session", async () => {
    const { DELETE } = await import("@/app/api/world/observation/route");

    // セッションIDが無効な削除要求は404で返して誤動作を防ぐ。
    const response = await DELETE(
      new Request("http://localhost/api/world/observation", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: "missing-session",
          observationIds: [123],
        }),
      })
    );

    expect(response.status).toBe(404);
  });
});
