import { describe, expect, it } from "vitest";

describe("world relation api session guard", () => {
  it("returns 404 when creating a relation with missing session", async () => {
    const { POST } = await import("@/app/api/world/relation/route");

    // セッションが存在しないRelation作成は404で返し、誤った500扱いを防ぐ。
    const response = await POST(
      new Request("http://localhost/api/world/relation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: "missing-session",
          fromEntityUuid: "from-entity",
          toEntityUuid: "to-entity",
          relation: "不正な関係",
        }),
      })
    );

    expect(response.status).toBe(404);
  });

  it("returns 404 when updating a relation with missing session", async () => {
    const { PATCH } = await import("@/app/api/world/relation/route");

    // セッション不存在の更新は世代を進めずに404を返す仕様に揃える。
    const response = await PATCH(
      new Request("http://localhost/api/world/relation", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: "missing-session",
          updates: [
            {
              id: 1,
              fromEntityUuid: "from-entity",
              toEntityUuid: "to-entity",
              relation: "更新関係",
            },
          ],
        }),
      })
    );

    expect(response.status).toBe(404);
  });

  it("returns 404 when deleting a relation with missing session", async () => {
    const { DELETE } = await import("@/app/api/world/relation/route");

    // セッションIDが不正な削除リクエストは404を返すことを確認する。
    const response = await DELETE(
      new Request("http://localhost/api/world/relation", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: "missing-session",
          relationId: 1,
        }),
      })
    );

    expect(response.status).toBe(404);
  });
});
