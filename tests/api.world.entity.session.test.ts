import { describe, expect, it } from "vitest";
import { createSession, getSession } from "@/lib/db/queries";

describe("world entity api session guard", () => {
  it("returns 404 when creating an entity with missing session", async () => {
    const { POST } = await import("@/app/api/world/entity/route");

    // 存在しないセッションでの作成はサーバーエラーではなく404で返す必要がある。
    const response = await POST(
      new Request("http://localhost/api/world/entity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: "missing-session",
          name: "不正なエンティティ",
          observations: ["観察"],
        }),
      })
    );

    expect(response.status).toBe(404);
  });

  it("returns 404 when updating an entity with missing session", async () => {
    const { PATCH } = await import("@/app/api/world/entity/route");

    // セッションが存在しない更新は世代を進めず、404を返すべき挙動を確認する。
    const response = await PATCH(
      new Request("http://localhost/api/world/entity", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: "missing-session",
          entityUuid: "missing-entity",
          name: "更新名",
          observations: ["更新観察"],
        }),
      })
    );

    expect(response.status).toBe(404);
  });

  it("returns 404 when deleting an entity with missing session", async () => {
    const { DELETE } = await import("@/app/api/world/entity/route");

    // 誤ったセッションでの削除は存在確認で止め、404を返すのが正しい。
    const response = await DELETE(
      new Request("http://localhost/api/world/entity", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: "missing-session",
          entityUuid: "missing-entity",
        }),
      })
    );

    expect(response.status).toBe(404);
  });

  it("returns 404 and keeps generation when updating a missing entity", async () => {
    const { PATCH } = await import("@/app/api/world/entity/route");
    const session = createSession("Entity missing");
    const currentGeneration = session.current_generation_id;

    // Entityが存在しない更新では世代を進めず、404で返ることを確認する。
    const response = await PATCH(
      new Request("http://localhost/api/world/entity", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: session.id,
          entityUuid: "missing-entity",
          name: "更新名",
        }),
      })
    );

    expect(response.status).toBe(404);
    expect(getSession(session.id)?.current_generation_id).toBe(currentGeneration);
  });

  it("returns 404 and keeps generation when deleting a missing entity", async () => {
    const { DELETE } = await import("@/app/api/world/entity/route");
    const session = createSession("Entity missing delete");
    const currentGeneration = session.current_generation_id;

    // 存在しないEntityの削除は世代更新せずに404で扱うべきである。
    const response = await DELETE(
      new Request("http://localhost/api/world/entity", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: session.id,
          entityUuid: "missing-entity",
        }),
      })
    );

    expect(response.status).toBe(404);
    expect(getSession(session.id)?.current_generation_id).toBe(currentGeneration);
  });

  it("returns 409 and keeps generation when creating duplicate entity names", async () => {
    const { POST } = await import("@/app/api/world/entity/route");
    const session = createSession("Entity duplicate");

    const firstResponse = await POST(
      new Request("http://localhost/api/world/entity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: session.id,
          name: "重複名",
          observations: [],
        }),
      })
    );

    expect(firstResponse.status).toBe(200);
    const payload = (await firstResponse.json()) as { generationId: number };

    // 同名Entity作成は衝突として扱い、世代を進めずに409で拒否するべきである。
    const response = await POST(
      new Request("http://localhost/api/world/entity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: session.id,
          name: "重複名",
          observations: [],
        }),
      })
    );

    expect(response.status).toBe(409);
    expect(getSession(session.id)?.current_generation_id).toBe(payload.generationId);
  });
});
