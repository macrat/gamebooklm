import { z } from "zod";
import { generateWithModel } from "../ai/client";
import {
  addObservations,
  createEntity,
  createRelation,
  listRelations,
  readEntity,
  renameEntity,
} from "../db/queries";

const responseSchema = z.object({
  entities: z
    .array(
      z.object({
        name: z.string(),
        observations: z.array(z.string()).optional(),
      })
    )
    .default([]),
  relations: z
    .array(
      z.object({
        from: z.string(),
        to: z.string(),
        relation: z.string(),
      })
    )
    .default([]),
  renames: z
    .array(
      z.object({
        from: z.string(),
        to: z.string(),
      })
    )
    .default([]),
});

function extractJson(text: string) {
  const trimmed = text.trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    return trimmed;
  }
  const jsonBlockMatch = trimmed.match(/```json\s*([\s\S]*?)```/i);
  if (jsonBlockMatch) return jsonBlockMatch[1];
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return null;
}

export async function runArchivist(
  sessionId: string,
  generationId: number,
  recentMessages: Array<{ role: string; content: string }>
) {
  const system = [
    "あなたはTRPGの記録係(Archivist)。",
    "新しく判明した事実をナレッジグラフに記録する。",
    "既存の情報と重複しないよう注意する。",
    "以下のJSONのみを出力する。",
  ].join("\n");

  const prompt = [
    "チャット記録:",
    ...recentMessages.map((msg) => `(${msg.role}) ${msg.content}`),
    "\nJSON出力フォーマット:",
    JSON.stringify({
      entities: [{ name: "", observations: [""] }],
      relations: [{ from: "", to: "", relation: "" }],
      renames: [{ from: "", to: "" }],
    }),
  ].join("\n");

  const result = await generateWithModel({
    system,
    messages: [{ role: "user", content: prompt }],
    temperature: 0.3,
  });

  if (result.error) {
    console.error("[Archivist] LLM error", result.error);
    return;
  }

  const jsonText = extractJson(result.text ?? "");
  if (!jsonText) return;

  let parsed: z.infer<typeof responseSchema> | null = null;
  try {
    const raw = JSON.parse(jsonText);
    const validated = responseSchema.safeParse(raw);
    if (validated.success) parsed = validated.data;
  } catch {
    parsed = null;
  }

  if (!parsed) return;

  const existingRelations = listRelations(sessionId, generationId);

  for (const rename of parsed.renames) {
    if (!rename.from.trim() || !rename.to.trim()) continue;
    const current = readEntity(sessionId, generationId, rename.from.trim());
    if (!current) continue;
    const target = readEntity(sessionId, generationId, rename.to.trim());
    if (target) continue;
    renameEntity(sessionId, generationId, current.uuid, rename.to.trim());
  }

  for (const entity of parsed.entities) {
    if (!entity.name.trim()) continue;
    const existing = readEntity(sessionId, generationId, entity.name.trim());
    if (existing) {
      if (entity.observations && entity.observations.length > 0) {
        addObservations(sessionId, generationId, existing.uuid, entity.observations);
      }
      continue;
    }
    createEntity(sessionId, generationId, entity.name.trim(), entity.observations ?? []);
  }

  for (const relation of parsed.relations) {
    if (!relation.from.trim() || !relation.to.trim() || !relation.relation.trim()) {
      continue;
    }
    const fromEntity =
      readEntity(sessionId, generationId, relation.from.trim()) ??
      ({
        uuid: createEntity(sessionId, generationId, relation.from.trim(), []),
      } as const);
    const toEntity =
      readEntity(sessionId, generationId, relation.to.trim()) ??
      ({
        uuid: createEntity(sessionId, generationId, relation.to.trim(), []),
      } as const);

    const exists = existingRelations.some(
      (rel) =>
        rel.from_entity_uuid === fromEntity.uuid &&
        rel.to_entity_uuid === toEntity.uuid &&
        rel.relation === relation.relation.trim()
    );
    if (exists) continue;
    createRelation(
      sessionId,
      generationId,
      fromEntity.uuid,
      toEntity.uuid,
      relation.relation.trim()
    );
  }
}
