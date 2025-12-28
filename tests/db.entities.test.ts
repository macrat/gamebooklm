import { describe, expect, it } from "vitest";
import {
  addObservations,
  createEntity,
  createGeneration,
  createRelation,
  createSession,
  deleteEntity,
  listEntities,
  readEntity,
  removeObservations,
  renameEntity,
  updateObservations,
} from "@/lib/db/queries";

describe("entities and observations", () => {
  it("creates entities and reads by name or uuid", () => {
    const session = createSession("World");
    const gen = session.current_generation_id;

    const uuid = createEntity(session.id, gen, "城塞都市", ["古い城壁", "交易が盛ん"]);

    const byUuid = readEntity(session.id, gen, uuid);
    const byName = readEntity(session.id, gen, "城塞都市");

    expect(byUuid?.uuid).toBe(uuid);
    expect(byUuid?.observations.length).toBe(2);
    expect(byName?.uuid).toBe(uuid);
  });

  it("renames entity and returns latest name", () => {
    const session = createSession("Rename");
    const gen = session.current_generation_id;

    const uuid = createEntity(session.id, gen, "旧名", []);
    const gen2 = createGeneration(session.id, "rename");
    renameEntity(session.id, gen2, uuid, "新名");

    const entities = listEntities(session.id, gen2);
    expect(entities[0].name).toBe("新名");
    const byName = readEntity(session.id, gen2, "新名");
    expect(byName?.uuid).toBe(uuid);
  });

  it("does not resolve entities by old names after rename", () => {
    const session = createSession("Rename Lookup");
    const gen = session.current_generation_id;

    const uuid = createEntity(session.id, gen, "旧名", []);
    const gen2 = createGeneration(session.id, "rename");
    renameEntity(session.id, gen2, uuid, "新名");

    // 最新の名前だけが参照可能であることを保証し、重複検索の混乱を防ぐ。
    expect(readEntity(session.id, gen2, "旧名")).toBeNull();
    expect(readEntity(session.id, gen2, "新名")?.uuid).toBe(uuid);
  });

  it("rejects duplicate entity names within the same session", () => {
    const session = createSession("Duplicate");
    const gen = session.current_generation_id;

    // セッション内で同名Entityが増殖しないことを確認して、参照の曖昧さを防ぐ。
    createEntity(session.id, gen, "市場", []);
    expect(() => createEntity(session.id, gen, "市場", [])).toThrow(
      "Entity name already exists"
    );

    const other = createEntity(session.id, gen, "広場", []);
    const gen2 = createGeneration(session.id, "rename-duplicate");
    expect(() => renameEntity(session.id, gen2, other, "市場")).toThrow(
      "Entity name already exists"
    );
  });

  it("adds and removes observations across generations", () => {
    const session = createSession("Obs");
    const gen = session.current_generation_id;
    const uuid = createEntity(session.id, gen, "図書館", ["静か"]);

    const gen2 = createGeneration(session.id, "add-obs");
    addObservations(session.id, gen2, uuid, ["古文書が多い"]);

    const withAdded = readEntity(session.id, gen2, uuid);
    expect(withAdded?.observations.length).toBe(2);

    const removeId = withAdded?.observations[0]?.id;
    expect(removeId).toBeDefined();

    const gen3 = createGeneration(session.id, "remove-obs");
    removeObservations(session.id, gen3, [removeId!]);

    const afterRemove = readEntity(session.id, gen3, uuid);
    expect(afterRemove?.observations.length).toBe(1);
  });

  it("updates observations while keeping rollback history", () => {
    const session = createSession("ObsUpdate");
    const gen = session.current_generation_id;
    const uuid = createEntity(session.id, gen, "鍛冶屋", ["火が絶えない"]);
    const original = readEntity(session.id, gen, uuid);
    const originalId = original?.observations[0]?.id;
    expect(originalId).toBeDefined();

    const gen2 = createGeneration(session.id, "update-obs");
    // 更新は削除+追加の差分管理で、巻き戻し時に古い観察を復元できるようにする。
    updateObservations(session.id, gen2, [
      { id: originalId!, content: "火が夜通し燃える" },
    ]);

    const updated = readEntity(session.id, gen2, uuid);
    expect(updated?.observations.length).toBe(1);
    expect(updated?.observations[0].content).toBe("火が夜通し燃える");

    const rolledBack = readEntity(session.id, gen, uuid);
    expect(rolledBack?.observations[0].content).toBe("火が絶えない");
  });

  it("returns related relations when reading an entity", () => {
    const session = createSession("Relations");
    const gen = session.current_generation_id;
    const hero = createEntity(session.id, gen, "勇者", []);
    const town = createEntity(session.id, gen, "村", []);

    // readEntityが入出関係のRelationを返すことで、関係性の把握漏れを防ぐ。
    createRelation(session.id, gen, hero, town, "村を守る");

    const heroView = readEntity(session.id, gen, hero);
    const townView = readEntity(session.id, gen, town);

    expect(heroView?.relations.length).toBe(1);
    expect(townView?.relations.length).toBe(1);
    expect(heroView?.relations[0].relation).toBe("村を守る");
  });

  it("deletes entities via generation markers", () => {
    const session = createSession("Delete");
    const gen = session.current_generation_id;

    const uuid = createEntity(session.id, gen, "砦", []);
    const beforeDelete = listEntities(session.id, gen);
    expect(beforeDelete.length).toBe(1);

    const gen2 = createGeneration(session.id, "delete-entity");
    deleteEntity(session.id, gen2, uuid);

    const afterDelete = listEntities(session.id, gen2);
    expect(afterDelete.length).toBe(0);
    const byName = readEntity(session.id, gen2, "砦");
    expect(byName).toBeNull();
  });
});
