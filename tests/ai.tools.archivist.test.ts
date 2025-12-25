import { describe, expect, it } from "vitest";
import { buildArchivistTools } from "@/lib/ai/tools";
import { createSession, listRelations } from "@/lib/db/queries";

describe("archivist tools", () => {
  it("skips duplicate relations when adding", async () => {
    const session = createSession("Archivist Tools", null);
    const gen = session.current_generation_id;
    const tools = buildArchivistTools(session.id, gen);

    // 同一のRelationが重複登録されないことを確認し、矛盾の増殖を防ぐ。
    await tools.add_relations.execute({
      relations: [{ from: "村", to: "城", relation: "所属" }],
    });
    await tools.add_relations.execute({
      relations: [{ from: "村", to: "城", relation: "所属" }],
    });

    const relations = listRelations(session.id, gen);
    expect(relations.length).toBe(1);
  });
});
