import { describe, expect, it } from "vitest";
import {
  addMessage,
  addObservations,
  createEntity,
  createGeneration,
  createRelation,
  createSession,
  deleteEntity,
  deleteMessage,
  searchChatHistory,
  searchKnowledgeGraph,
} from "@/lib/db/queries";

describe("search behavior", () => {
  it("respects edits and deletions in chat search", () => {
    const session = createSession("Search", null);
    const gen = session.current_generation_id;

    const messageId = addMessage(session.id, gen, "user", "最初のメモ");
    const gen2 = createGeneration(session.id, "delete-message");
    deleteMessage(session.id, gen2, messageId);

    const results = searchChatHistory(session.id, gen2, "メモ");
    expect(results.length).toBe(0);
  });

  it("scopes knowledge graph search to session", () => {
    const sessionA = createSession("A", null);
    const sessionB = createSession("B", null);

    const genA = sessionA.current_generation_id;
    const genB = sessionB.current_generation_id;

    const uuidA = createEntity(sessionA.id, genA, "灯台", ["海に立つ"]);
    const uuidB = createEntity(sessionB.id, genB, "灯台", ["山に立つ"]);

    createRelation(sessionA.id, genA, uuidA, uuidA, "灯台を守護する");
    createRelation(sessionB.id, genB, uuidB, uuidB, "灯台を監視する");

    const resultsA = searchKnowledgeGraph(sessionA.id, genA, "灯台");
    expect(resultsA.entities.length).toBe(1);
    expect(resultsA.entities[0].uuid).toBe(uuidA);
    expect(resultsA.relations.length).toBe(1);
  });

  it("excludes observations and relations tied to deleted entities", () => {
    const session = createSession("Search deletion", null);
    const gen = session.current_generation_id;

    const heroUuid = createEntity(session.id, gen, "勇者", ["村の守り手"]);
    const townUuid = createEntity(session.id, gen, "村", ["静かな谷"]);
    // Entity削除後に観察やRelationが検索に残ると誤情報になるため、削除を反映できるか確認する。
    addObservations(session.id, gen, heroUuid, ["古い伝承を知る"]);
    createRelation(session.id, gen, heroUuid, townUuid, "村を護衛する");

    const gen2 = createGeneration(session.id, "delete-entity");
    deleteEntity(session.id, gen2, heroUuid);

    const results = searchKnowledgeGraph(session.id, gen2, "護衛");
    const observationResults = searchKnowledgeGraph(session.id, gen2, "伝承");

    expect(results.relations.length).toBe(0);
    expect(observationResults.observations.length).toBe(0);
  });
});
