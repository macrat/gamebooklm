import { describe, expect, it } from "vitest";
import { formatRelationContext } from "@/lib/agents/searcher";
import type { RelationRecord } from "@/lib/types/models";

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
});
