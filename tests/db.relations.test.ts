import { describe, expect, it } from "vitest";
import {
  createEntity,
  createGeneration,
  createRelation,
  createSession,
  deleteRelation,
  listRelations,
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
});
