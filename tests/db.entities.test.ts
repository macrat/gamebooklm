import { describe, expect, it } from "vitest";
import {
  addObservations,
  createEntity,
  createGeneration,
  createSession,
  deleteEntity,
  listEntities,
  readEntity,
  removeObservations,
  renameEntity,
} from "@/lib/db/queries";

describe("entities and observations", () => {
  it("creates entities and reads by name or uuid", () => {
    const session = createSession("World", null);
    const gen = session.current_generation_id;

    const uuid = createEntity(session.id, gen, "城塞都市", ["古い城壁", "交易が盛ん"]);

    const byUuid = readEntity(session.id, gen, uuid);
    const byName = readEntity(session.id, gen, "城塞都市");

    expect(byUuid?.uuid).toBe(uuid);
    expect(byUuid?.observations.length).toBe(2);
    expect(byName?.uuid).toBe(uuid);
  });

  it("renames entity and returns latest name", () => {
    const session = createSession("Rename", null);
    const gen = session.current_generation_id;

    const uuid = createEntity(session.id, gen, "旧名", []);
    const gen2 = createGeneration(session.id, "rename");
    renameEntity(session.id, gen2, uuid, "新名");

    const entities = listEntities(session.id, gen2);
    expect(entities[0].name).toBe("新名");
    const byName = readEntity(session.id, gen2, "新名");
    expect(byName?.uuid).toBe(uuid);
  });

  it("adds and removes observations across generations", () => {
    const session = createSession("Obs", null);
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

  it("deletes entities via generation markers", () => {
    const session = createSession("Delete", null);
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
