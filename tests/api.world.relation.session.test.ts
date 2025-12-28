import { describe, expect, it } from "vitest";
import {
  createEntity,
  createRelation,
  createSession,
  getSession,
} from "@/lib/db/queries";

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

  it("returns 404 and keeps generation when creating with missing entities", async () => {
    const { POST } = await import("@/app/api/world/relation/route");
    const session = createSession("Relation missing entities");
    const currentGeneration = session.current_generation_id;

    // 存在しないEntityを参照するRelation作成は404で止める。
    const response = await POST(
      new Request("http://localhost/api/world/relation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: session.id,
          fromEntityUuid: "missing-from",
          toEntityUuid: "missing-to",
          relation: "不正な関係",
        }),
      })
    );

    expect(response.status).toBe(404);
    expect(getSession(session.id)?.current_generation_id).toBe(currentGeneration);
  });

  it("returns 404 and keeps generation when updating a missing relation", async () => {
    const { PATCH } = await import("@/app/api/world/relation/route");
    const session = createSession("Relation missing update");
    const currentGeneration = session.current_generation_id;

    // 存在しないRelationの更新は世代を進めず404で返す必要がある。
    const response = await PATCH(
      new Request("http://localhost/api/world/relation", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: session.id,
          updates: [
            {
              id: 999,
              fromEntityUuid: "from",
              toEntityUuid: "to",
              relation: "更新不可",
            },
          ],
        }),
      })
    );

    expect(response.status).toBe(404);
    expect(getSession(session.id)?.current_generation_id).toBe(currentGeneration);
  });

  it("returns 404 and keeps generation when deleting a missing relation", async () => {
    const { DELETE } = await import("@/app/api/world/relation/route");
    const session = createSession("Relation missing delete");
    const currentGeneration = session.current_generation_id;

    // 存在しないRelationの削除は世代更新を起こさない。
    const response = await DELETE(
      new Request("http://localhost/api/world/relation", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: session.id,
          relationId: 999,
        }),
      })
    );

    expect(response.status).toBe(404);
    expect(getSession(session.id)?.current_generation_id).toBe(currentGeneration);
  });

  it("returns 404 and keeps generation when updating relation with missing entity", async () => {
    const { PATCH } = await import("@/app/api/world/relation/route");
    const session = createSession("Relation missing entity update");
    const currentGeneration = session.current_generation_id;
    const from = createEntity(session.id, currentGeneration, "城門", []);
    const to = createEntity(session.id, currentGeneration, "騎士団", []);
    const relationId = createRelation(session.id, currentGeneration, from, to, "防衛");

    // 存在しないEntityを参照する更新は整合性を損ねるため、404で止める必要がある。
    const response = await PATCH(
      new Request("http://localhost/api/world/relation", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: session.id,
          updates: [
            {
              id: relationId,
              fromEntityUuid: from,
              toEntityUuid: "missing-entity",
              relation: "護衛",
            },
          ],
        }),
      })
    );

    expect(response.status).toBe(404);
    expect(getSession(session.id)?.current_generation_id).toBe(currentGeneration);
  });

  it("returns 400 and keeps generation when creating with blank relation", async () => {
    const { POST } = await import("@/app/api/world/relation/route");
    const session = createSession("Relation blank");
    const currentGeneration = session.current_generation_id;
    const from = createEntity(session.id, currentGeneration, "市場", []);
    const to = createEntity(session.id, currentGeneration, "商人", []);

    // 空白だけのRelationは情報価値が無いため、400で拒否すべきである。
    const response = await POST(
      new Request("http://localhost/api/world/relation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: session.id,
          fromEntityUuid: from,
          toEntityUuid: to,
          relation: "   ",
        }),
      })
    );

    expect(response.status).toBe(400);
    expect(getSession(session.id)?.current_generation_id).toBe(currentGeneration);
  });
});
