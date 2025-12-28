import { describe, expect, it } from "vitest";
import { buildArchivistTools, buildNarratorTools } from "@/lib/ai/tools";
import {
  createEntity,
  createRelation,
  createSession,
  getScene,
  listRelations,
  readEntity,
} from "@/lib/db/queries";

describe("narrator tools extra coverage", () => {
  it("rolls dice within expected bounds", async () => {
    const session = createSession("Dice Roll");
    const gen = session.current_generation_id;
    const tools = buildNarratorTools(session.id, gen);

    // ダイス結果が範囲内に収まり、UI側の表示前提が壊れないことを確認する。
    const result = await tools.dice_roll.execute({ sides: 6, count: 3 });
    expect(result.rolls).toHaveLength(3);
    for (const roll of result.rolls) {
      expect(roll).toBeGreaterThanOrEqual(1);
      expect(roll).toBeLessThanOrEqual(6);
    }
    expect(result.total).toBeGreaterThanOrEqual(3);
    expect(result.total).toBeLessThanOrEqual(18);
  });

  it("updates scene state through tool", async () => {
    const session = createSession("Scene Update");
    const gen = session.current_generation_id;
    const tools = buildNarratorTools(session.id, gen);

    // シーン更新が永続化され、文脈共有に使えることを確認する。
    await tools.update_scene.execute({
      in_game_date: "3日目",
      time_of_day: "夕暮れ",
      location: "港",
      notes: "霧が濃い",
    });

    const scene = getScene(session.id, gen);
    expect(scene?.in_game_date).toBe("3日目");
    expect(scene?.time_of_day).toBe("夕暮れ");
    expect(scene?.location).toBe("港");
    expect(scene?.notes).toBe("霧が濃い");
  });
});

describe("archivist tools extra coverage", () => {
  it("creates entities and handles duplicates", async () => {
    const session = createSession("Entity Create");
    const gen = session.current_generation_id;
    const tools = buildArchivistTools(session.id, gen);

    const created = await tools.create_entity.execute({
      name: "古代遺跡",
      observations: ["石碑がある"],
    });
    expect(created.ok).toBe(true);
    expect(created.uuid).toBeDefined();
    expect(readEntity(session.id, gen, "古代遺跡")?.observations).toHaveLength(1);

    // 同名の重複登録は失敗として返ることを確認し、整合性の崩壊を防ぐ。
    const duplicate = await tools.create_entity.execute({
      name: "古代遺跡",
      observations: [],
    });
    expect(duplicate.ok).toBe(false);
  });

  it("renames entities and rejects invalid requests", async () => {
    const session = createSession("Entity Rename");
    const gen = session.current_generation_id;
    const tools = buildArchivistTools(session.id, gen);
    const uuid = createEntity(session.id, gen, "旧名", []);

    const renamed = await tools.rename_entity.execute({ identifier: uuid, name: "新名" });
    expect(renamed.ok).toBe(true);
    expect(readEntity(session.id, gen, "新名")?.uuid).toBe(uuid);

    // 空文字や不正識別子の更新は拒否し、誤った更新を防ぐ。
    const invalid = await tools.rename_entity.execute({
      identifier: " ",
      name: " ",
    });
    expect(invalid.ok).toBe(false);
  });

  it("adds, updates, and removes observations", async () => {
    const session = createSession("Observation Tools");
    const gen = session.current_generation_id;
    const tools = buildArchivistTools(session.id, gen);
    const uuid = createEntity(session.id, gen, "灯台", ["白い壁"]);

    await tools.add_observations.execute({
      identifier: uuid,
      observations: ["海風が強い"],
    });
    let view = readEntity(session.id, gen, uuid);
    expect(view?.observations).toHaveLength(2);

    const targetId = view?.observations[0]?.id ?? 0;
    await tools.update_observations.execute({
      updates: [{ id: targetId, content: "白い壁が目立つ" }],
    });
    view = readEntity(session.id, gen, uuid);
    const contents = view?.observations.map((obs) => obs.content) ?? [];
    expect(contents).toContain("白い壁が目立つ");
    expect(contents).not.toContain("白い壁");

    const updatedId =
      view?.observations.find((obs) => obs.content === "白い壁が目立つ")?.id ?? 0;
    await tools.remove_observations.execute({ observationIds: [updatedId] });
    view = readEntity(session.id, gen, uuid);
    expect(view?.observations).toHaveLength(1);
  });

  it("returns error when adding observations to unknown entity", async () => {
    const session = createSession("Observation Error");
    const gen = session.current_generation_id;
    const tools = buildArchivistTools(session.id, gen);

    // Entityが特定できない場合は失敗を返し、無意味な更新を避ける。
    const result = await tools.add_observations.execute({
      identifier: " ",
      observations: ["空の観察"],
    });
    expect(result.ok).toBe(false);
  });

  it("updates relations and skips duplicates", async () => {
    const session = createSession("Relation Update");
    const gen = session.current_generation_id;
    const tools = buildArchivistTools(session.id, gen);
    const from = createEntity(session.id, gen, "隊長", []);
    const to = createEntity(session.id, gen, "隊員", []);

    const relationId = createRelation(session.id, gen, from, to, "指揮する");
    const duplicateId = createRelation(session.id, gen, from, to, "護衛する");
    createRelation(session.id, gen, from, to, "信頼する");

    await tools.update_relations.execute({
      updates: [
        { id: relationId, from, to, relation: "尊敬する" },
        { id: duplicateId, from, to, relation: "信頼する" },
      ],
    });

    // 既存Relationとの重複更新は無視され、最初のRelationだけが更新される。
    const relations = listRelations(session.id, gen);
    const relationTexts = relations.map((item) => item.relation);
    expect(relationTexts).toContain("尊敬する");
    expect(relationTexts).toContain("護衛する");
    expect(relationTexts).toContain("信頼する");
  });

  it("skips duplicate updates within the same batch", async () => {
    const session = createSession("Relation Batch Dedup");
    const gen = session.current_generation_id;
    const tools = buildArchivistTools(session.id, gen);
    const from = createEntity(session.id, gen, "旅人", []);
    const to = createEntity(session.id, gen, "案内人", []);

    const firstId = createRelation(session.id, gen, from, to, "同行する");
    const secondId = createRelation(session.id, gen, from, to, "護衛する");

    await tools.update_relations.execute({
      updates: [
        { id: firstId, from, to, relation: "協力する" },
        { id: secondId, from, to, relation: "協力する" },
      ],
    });

    // 同一バッチ内で同じRelationに更新される場合は重複を避ける。
    const relations = listRelations(session.id, gen);
    const texts = relations.map((relation) => relation.relation);
    expect(texts.filter((text) => text === "協力する")).toHaveLength(1);
    expect(texts).toContain("護衛する");
    expect(texts).not.toContain("同行する");
  });
});
