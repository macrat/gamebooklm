import { describe, expect, it } from "vitest";
import { formatRelationContext, runSearcher } from "@/lib/agents/searcher";
import type { RelationRecord } from "@/lib/types/models";
import { createSession } from "@/lib/db/queries";

describe("searcher relation formatting", () => {
  it("prefers entity names when formatting relation context", () => {
    const relations: RelationRecord[] = [
      {
        id: 1,
        session_id: "s1",
        from_entity_uuid: "from-uuid",
        to_entity_uuid: "to-uuid",
        relation: "友好関係",
        generation_id: 1,
      },
    ];
    const nameMap = new Map<string, string>([
      ["from-uuid", "王都"],
      ["to-uuid", "港町"],
    ]);

    // Searcherの参照出力では、UUIDではなくEntity名を使うことで理解しやすくする。
    const formatted = formatRelationContext(relations, nameMap);
    expect(formatted).toBe("- 王都 -> 港町: 友好関係");
  });

  it("returns default text when no records exist", async () => {
    const session = createSession("Searcher Empty", null);
    const gen = session.current_generation_id;

    // 参照情報がない場合はSearchツールを呼び出さず既定メッセージを返す。
    const response = await runSearcher(session.id, gen, "未登録の情報");
    expect(response).toBe("情報が記録されていない");
  });
});
