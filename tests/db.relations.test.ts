import { describe, expect, it } from "vitest";
import {
  createEntity,
  createGeneration,
  createRelation,
  createSession,
  deleteEntity,
  deleteRelation,
  listRelations,
  readEntity,
  updateRelations,
} from "@/lib/db/queries";

describe("relations", () => {
  it("creates and deletes relations", () => {
    const session = createSession("Relations", null);
    const gen = session.current_generation_id;

    const from = createEntity(session.id, gen, "勇者", []);
    const to = createEntity(session.id, gen, "王", []);

    const relationId = createRelation(session.id, gen, from, to, "忠誠を誓う");
    const relations = listRelations(session.id, gen);
    expect(relations.length).toBe(1);
    expect(relations[0].id).toBe(relationId);

    const gen2 = createGeneration(session.id, "delete-relation");
    deleteRelation(session.id, gen2, relationId);
    const afterDelete = listRelations(session.id, gen2);
    expect(afterDelete.length).toBe(0);
  });

  it("updates relations and preserves rollback history", () => {
    const session = createSession("Relation Update", null);
    const gen = session.current_generation_id;
    const from = createEntity(session.id, gen, "王都", []);
    const to = createEntity(session.id, gen, "港町", []);
    const relationId = createRelation(session.id, gen, from, to, "交易路");

    const gen2 = createGeneration(session.id, "update-relation");
    // 更新は削除+追加で履歴を残し、巻き戻し時に古いRelationを参照できるようにする。
    updateRelations(session.id, gen2, [
      {
        id: relationId,
        fromEntityUuid: from,
        toEntityUuid: to,
        relation: "同盟関係",
      },
    ]);

    const updated = listRelations(session.id, gen2);
    expect(updated.length).toBe(1);
    expect(updated[0].relation).toBe("同盟関係");

    const rolledBack = listRelations(session.id, gen);
    expect(rolledBack.length).toBe(1);
    expect(rolledBack[0].relation).toBe("交易路");
  });

  it("omits relations that reference deleted entities and restores on rollback", () => {
    const session = createSession("Relation Entity Delete", null);
    const gen = session.current_generation_id;
    const from = createEntity(session.id, gen, "古城", []);
    const to = createEntity(session.id, gen, "城主", []);
    createRelation(session.id, gen, from, to, "支配者");

    const gen2 = createGeneration(session.id, "delete-entity");
    // Entity削除後は関係も表示から消え、知識グラフの整合性が保たれることを確認する。
    deleteEntity(session.id, gen2, to);
    expect(listRelations(session.id, gen2)).toHaveLength(0);
    expect(readEntity(session.id, gen2, from)?.relations ?? []).toHaveLength(0);

    const rolledBack = listRelations(session.id, gen);
    expect(rolledBack).toHaveLength(1);
    expect(rolledBack[0].relation).toBe("支配者");
  });
});
