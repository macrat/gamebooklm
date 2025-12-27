import { randomUUID } from "crypto";
import { getDb } from "./index";
import type {
  EntityObservationRecord,
  EntityRecord,
  EntityView,
  MessageRecord,
  RelationRecord,
  SceneRecord,
  SessionIntroRecord,
  SessionRecord,
  TaskRecord,
} from "../types/models";

const now = () => new Date().toISOString();

export function createSession(title: string) {
  const db = getDb();
  const sessionId = randomUUID();
  const createdAt = now();

  const insertSession = db.prepare(
    `INSERT INTO sessions (id, title, created_at, current_generation_id, intro_message_id)
     VALUES (?, ?, ?, ?, ?)`
  );
  const insertGeneration = db.prepare(
    `INSERT INTO generations (session_id, parent_id, created_at, note)
     VALUES (?, ?, ?, ?)`
  );
  const updateSessionGen = db.prepare(
    "UPDATE sessions SET current_generation_id = ? WHERE id = ?"
  );
  const result = db.transaction(() => {
    insertSession.run(sessionId, title, createdAt, 0, null);
    const gen = insertGeneration.run(sessionId, null, createdAt, "init");
    const generationId = Number(gen.lastInsertRowid);
    updateSessionGen.run(generationId, sessionId);

    return {
      id: sessionId,
      title,
      created_at: createdAt,
      current_generation_id: generationId,
      intro_message_id: null,
    } satisfies SessionRecord;
  })();

  return result;
}

export function listSessions() {
  const db = getDb();
  return db
    .prepare("SELECT * FROM sessions ORDER BY created_at DESC")
    .all() as SessionRecord[];
}

export function getSession(sessionId: string) {
  const db = getDb();
  return db.prepare("SELECT * FROM sessions WHERE id = ?").get(sessionId) as
    | SessionRecord
    | undefined;
}

export function renameSession(sessionId: string, title: string) {
  const db = getDb();
  db.prepare("UPDATE sessions SET title = ? WHERE id = ?").run(title, sessionId);
}

export function createSessionIntro(
  sessionId: string,
  userPrompt: string | null,
  assistantMessage: string,
  userMessageId?: number | null,
  assistantMessageId?: number | null,
  createdAt?: string
) {
  const db = getDb();
  // イントロは世代に紐付けずに保持し、巻き戻し対象外として扱う。
  db.prepare(
    `INSERT INTO session_intros (
      session_id,
      user_prompt,
      assistant_message,
      user_message_id,
      assistant_message_id,
      created_at,
      updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    sessionId,
    userPrompt,
    assistantMessage,
    userMessageId ?? null,
    assistantMessageId ?? null,
    createdAt ?? now(),
    now()
  );
}

export function updateSessionIntroMessage(sessionId: string, assistantMessage: string) {
  const db = getDb();
  // イントロ編集は履歴を増やさず、セッション単位の固定情報として上書きする。
  const result = db
    .prepare(
      `UPDATE session_intros
       SET assistant_message = ?, updated_at = ?
       WHERE session_id = ?`
    )
    .run(assistantMessage, now(), sessionId);
  if (result.changes === 0) {
    throw new Error("Session intro not found");
  }
}

export function getSessionIntro(sessionId: string): SessionIntroRecord | null {
  const db = getDb();
  const intro = db
    .prepare("SELECT * FROM session_intros WHERE session_id = ?")
    .get(sessionId) as SessionIntroRecord | undefined;
  if (intro) return intro;

  // 旧仕様でmessagesに保存されたイントロがあれば、session_introsに移行して参照する。
  const session = getSession(sessionId);
  if (!session?.intro_message_id) return null;

  const legacyAssistant = getMessageByIdForSession(sessionId, session.intro_message_id);
  if (!legacyAssistant) return null;

  const legacyUser = db
    .prepare(
      `SELECT * FROM messages
       WHERE session_id = ?
         AND generation_id = ?
         AND role = 'user'
         AND created_at <= ?
       ORDER BY created_at DESC, id DESC
       LIMIT 1`
    )
    .get(sessionId, legacyAssistant.generation_id, legacyAssistant.created_at) as
    | MessageRecord
    | undefined;

  createSessionIntro(
    sessionId,
    legacyUser?.content ?? null,
    legacyAssistant.content,
    legacyUser?.id ?? null,
    legacyAssistant.id,
    legacyAssistant.created_at
  );
  // 旧カラムの参照を不要にするため、移行後はNULLに戻す。
  db.prepare("UPDATE sessions SET intro_message_id = NULL WHERE id = ?").run(sessionId);

  return (
    (db.prepare("SELECT * FROM session_intros WHERE session_id = ?").get(sessionId) as
      | SessionIntroRecord
      | undefined) ?? null
  );
}

export function deleteSession(sessionId: string) {
  const db = getDb();
  db.prepare("DELETE FROM sessions WHERE id = ?").run(sessionId);
}

export function createGeneration(sessionId: string, note?: string | null) {
  const db = getDb();
  const session = getSession(sessionId);
  if (!session) throw new Error("Session not found");

  const gen = db
    .prepare(
      `INSERT INTO generations (session_id, parent_id, created_at, note)
       VALUES (?, ?, ?, ?)`
    )
    .run(sessionId, session.current_generation_id, now(), note ?? null);

  const generationId = Number(gen.lastInsertRowid);
  db.prepare("UPDATE sessions SET current_generation_id = ? WHERE id = ?").run(
    generationId,
    sessionId
  );

  return generationId;
}

export function rollbackSession(sessionId: string, generationId: number) {
  const db = getDb();
  db.prepare("UPDATE sessions SET current_generation_id = ? WHERE id = ?").run(
    generationId,
    sessionId
  );
}

export function addMessage(
  sessionId: string,
  generationId: number,
  role: MessageRecord["role"],
  content: string,
  editedFromId?: number | null
) {
  const db = getDb();
  const result = db
    .prepare(
      `INSERT INTO messages (session_id, generation_id, role, content, created_at, edited_from_id)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(sessionId, generationId, role, content, now(), editedFromId ?? null);
  return Number(result.lastInsertRowid);
}

export function deleteMessage(
  sessionId: string,
  generationId: number,
  messageId: number
) {
  const db = getDb();
  db.prepare(
    `INSERT INTO deletions (session_id, generation_id, target_type, target_id)
     VALUES (?, ?, 'message', ?)`
  ).run(sessionId, generationId, String(messageId));
}

export function listMessages(sessionId: string, generationId: number) {
  const db = getDb();
  // イントロは世代管理外で別保存するため、履歴表示には混ぜない。
  return db
    .prepare(
      `SELECT * FROM messages
       WHERE session_id = ?
         AND generation_id <= ?
         AND id NOT IN (
           SELECT user_message_id FROM session_intros
           WHERE session_id = ? AND user_message_id IS NOT NULL
         )
         AND id NOT IN (
           SELECT assistant_message_id FROM session_intros
           WHERE session_id = ? AND assistant_message_id IS NOT NULL
         )
         AND id NOT IN (
           SELECT edited_from_id FROM messages
           WHERE session_id = ?
             AND generation_id <= ?
             AND edited_from_id IS NOT NULL
         )
         AND id NOT IN (
           SELECT target_id FROM deletions
           WHERE session_id = ?
             AND generation_id <= ?
             AND target_type = 'message'
         )
       ORDER BY created_at ASC`
    )
    .all(
      sessionId,
      generationId,
      sessionId,
      sessionId,
      sessionId,
      generationId,
      sessionId,
      generationId
    ) as MessageRecord[];
}

export function getMessageById(messageId: number) {
  const db = getDb();
  return db.prepare("SELECT * FROM messages WHERE id = ?").get(messageId) as
    | MessageRecord
    | undefined;
}

export function getMessageByIdForSession(sessionId: string, messageId: number) {
  const db = getDb();
  // セッション境界を越えたメッセージ操作を防ぐため、セッションIDを必ず条件に含める。
  return db
    .prepare("SELECT * FROM messages WHERE id = ? AND session_id = ?")
    .get(messageId, sessionId) as MessageRecord | undefined;
}

export function isGenerationInSession(sessionId: string, generationId: number) {
  const db = getDb();
  // 異なるセッションの世代に巻き戻すと履歴整合性が崩れるため、所属チェック専用に判定する。
  const result = db
    .prepare("SELECT 1 FROM generations WHERE id = ? AND session_id = ?")
    .get(generationId, sessionId);
  return Boolean(result);
}

export function updateScene(
  sessionId: string,
  generationId: number,
  scene: Partial<Pick<SceneRecord, "in_game_date" | "time_of_day" | "location" | "notes">>
) {
  const db = getDb();
  db.prepare(
    `INSERT INTO scene_state (session_id, generation_id, in_game_date, time_of_day, location, notes)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    sessionId,
    generationId,
    scene.in_game_date ?? null,
    scene.time_of_day ?? null,
    scene.location ?? null,
    scene.notes ?? null
  );
}

export function getScene(sessionId: string, generationId: number) {
  const db = getDb();
  return db
    .prepare(
      `SELECT * FROM scene_state
       WHERE session_id = ?
         AND generation_id <= ?
       ORDER BY generation_id DESC, id DESC
       LIMIT 1`
    )
    .get(sessionId, generationId) as SceneRecord | undefined;
}

export function createTask(
  sessionId: string,
  generationId: number,
  content: string,
  status: TaskRecord["status"] = "active"
) {
  const db = getDb();
  const taskId = randomUUID();
  db.prepare(
    `INSERT INTO tasks (task_id, session_id, generation_id, status, content)
     VALUES (?, ?, ?, ?, ?)`
  ).run(taskId, sessionId, generationId, status, content);
  return taskId;
}

export function updateTask(
  sessionId: string,
  generationId: number,
  taskId: string,
  content: string,
  status: TaskRecord["status"]
) {
  const db = getDb();
  db.prepare(
    `INSERT INTO tasks (task_id, session_id, generation_id, status, content)
     VALUES (?, ?, ?, ?, ?)`
  ).run(taskId, sessionId, generationId, status, content);
}

export function deleteTask(sessionId: string, generationId: number, taskId: string) {
  const db = getDb();
  db.prepare(
    `INSERT INTO deletions (session_id, generation_id, target_type, target_id)
     VALUES (?, ?, 'task', ?)`
  ).run(sessionId, generationId, taskId);
}

export function listTasks(sessionId: string, generationId: number) {
  const db = getDb();
  // 同一世代で複数回更新された場合でも最新の1件のみ返し、UIの重複表示を防ぐ。
  return db
    .prepare(
      `SELECT t.* FROM tasks t
       WHERE t.session_id = ?
         AND t.id = (
           SELECT t2.id
           FROM tasks t2
           WHERE t2.session_id = ?
             AND t2.task_id = t.task_id
             AND t2.generation_id <= ?
           ORDER BY t2.generation_id DESC, t2.id DESC
           LIMIT 1
         )
         AND t.task_id NOT IN (
           SELECT target_id FROM deletions
           WHERE session_id = ? AND generation_id <= ? AND target_type = 'task'
         )
       ORDER BY t.id ASC`
    )
    .all(sessionId, sessionId, generationId, sessionId, generationId) as TaskRecord[];
}

export function createEntity(
  sessionId: string,
  generationId: number,
  name: string,
  observations: string[] = []
) {
  const db = getDb();
  const trimmedName = name.trim();
  // セッション内で同名のEntityが同時に存在しないよう、世代スナップショット基準で重複を拒否する。
  const existing = findActiveEntityUuidByName(sessionId, generationId, trimmedName);
  if (existing) {
    throw new Error("Entity name already exists");
  }
  const uuid = randomUUID();
  const insertEntity = db.prepare(
    `INSERT INTO entities (uuid, session_id, created_generation_id)
     VALUES (?, ?, ?)`
  );
  const insertName = db.prepare(
    `INSERT INTO entity_names (entity_uuid, generation_id, name)
     VALUES (?, ?, ?)`
  );
  const insertObservation = db.prepare(
    `INSERT INTO entity_observations (entity_uuid, generation_id, content)
     VALUES (?, ?, ?)`
  );

  db.transaction(() => {
    insertEntity.run(uuid, sessionId, generationId);
    insertName.run(uuid, generationId, trimmedName);
    for (const observation of observations) {
      if (observation.trim().length === 0) continue;
      insertObservation.run(uuid, generationId, observation.trim());
    }
  })();

  return uuid;
}

export function renameEntity(
  sessionId: string,
  generationId: number,
  entityUuid: string,
  name: string
) {
  const db = getDb();
  const entity = db
    .prepare("SELECT uuid FROM entities WHERE uuid = ? AND session_id = ?")
    .get(entityUuid, sessionId) as EntityRecord | undefined;
  if (!entity) throw new Error("Entity not found");
  const trimmedName = name.trim();
  // 同名のEntityが存在する場合は名前競合とみなし、改名を拒否する。
  const existing = findActiveEntityUuidByName(sessionId, generationId, trimmedName);
  if (existing && existing !== entityUuid) {
    throw new Error("Entity name already exists");
  }
  if (existing === entityUuid) return;

  db.prepare(
    `INSERT INTO entity_names (entity_uuid, generation_id, name)
     VALUES (?, ?, ?)`
  ).run(entityUuid, generationId, trimmedName);
}

export function deleteEntity(
  sessionId: string,
  generationId: number,
  entityUuid: string
) {
  const db = getDb();
  db.prepare(
    `INSERT INTO deletions (session_id, generation_id, target_type, target_id)
     VALUES (?, ?, 'entity', ?)`
  ).run(sessionId, generationId, entityUuid);
}

export function addObservations(
  sessionId: string,
  generationId: number,
  entityUuid: string,
  observations: string[]
) {
  const db = getDb();
  const entity = db
    .prepare("SELECT uuid FROM entities WHERE uuid = ? AND session_id = ?")
    .get(entityUuid, sessionId) as EntityRecord | undefined;
  if (!entity) throw new Error("Entity not found");

  const insertObservation = db.prepare(
    `INSERT INTO entity_observations (entity_uuid, generation_id, content)
     VALUES (?, ?, ?)`
  );

  db.transaction(() => {
    for (const observation of observations) {
      if (observation.trim().length === 0) continue;
      insertObservation.run(entityUuid, generationId, observation.trim());
    }
  })();
}

export function removeObservations(
  sessionId: string,
  generationId: number,
  observationIds: number[]
) {
  const db = getDb();
  const insertDeletion = db.prepare(
    `INSERT INTO deletions (session_id, generation_id, target_type, target_id)
     VALUES (?, ?, 'observation', ?)`
  );

  db.transaction(() => {
    for (const id of observationIds) {
      insertDeletion.run(sessionId, generationId, String(id));
    }
  })();
}

export function updateObservations(
  sessionId: string,
  generationId: number,
  updates: Array<{ id: number; content: string }>
) {
  const db = getDb();
  const insertDeletion = db.prepare(
    `INSERT INTO deletions (session_id, generation_id, target_type, target_id)
     VALUES (?, ?, 'observation', ?)`
  );
  const insertObservation = db.prepare(
    `INSERT INTO entity_observations (entity_uuid, generation_id, content)
     VALUES (?, ?, ?)`
  );
  const selectObservation = db.prepare(
    `SELECT eo.id, eo.entity_uuid FROM entity_observations eo
     JOIN entities e ON e.uuid = eo.entity_uuid
     WHERE eo.id = ? AND e.session_id = ?`
  );

  db.transaction(() => {
    for (const update of updates) {
      const trimmed = update.content.trim();
      if (!trimmed) continue;
      const row = selectObservation.get(update.id, sessionId) as
        | { id: number; entity_uuid: string }
        | undefined;
      if (!row) {
        throw new Error("Observation not found");
      }
      // 世代差分で更新を表現するため、古い観察は削除扱いにして新しい内容を追加する。
      insertDeletion.run(sessionId, generationId, String(update.id));
      insertObservation.run(row.entity_uuid, generationId, trimmed);
    }
  })();
}

export function areObservationIdsActive(
  sessionId: string,
  generationId: number,
  observationIds: number[]
) {
  if (observationIds.length === 0) return false;
  const db = getDb();
  const uniqueIds = Array.from(new Set(observationIds));
  const placeholders = uniqueIds.map(() => "?").join(", ");
  // 更新/削除対象の観察が現行世代で有効かを確認し、存在しないIDで世代が進むのを防ぐ。
  const rows = db
    .prepare(
      `SELECT eo.id FROM entity_observations eo
       JOIN entities e ON e.uuid = eo.entity_uuid
       WHERE e.session_id = ?
         AND eo.id IN (${placeholders})
         AND eo.id NOT IN (
           SELECT target_id FROM deletions
           WHERE session_id = ? AND generation_id <= ? AND target_type = 'observation'
         )`
    )
    .all(sessionId, ...uniqueIds, sessionId, generationId) as Array<{ id: number }>;
  return rows.length === uniqueIds.length;
}

export function listEntities(sessionId: string, generationId: number) {
  const db = getDb();
  return db
    .prepare(
      `SELECT e.uuid,
        (
          SELECT name FROM entity_names
          WHERE entity_uuid = e.uuid AND generation_id <= ?
          ORDER BY generation_id DESC, id DESC
          LIMIT 1
        ) AS name
       FROM entities e
       WHERE e.session_id = ?
         AND e.created_generation_id <= ?
         AND e.uuid NOT IN (
           SELECT target_id FROM deletions
           WHERE session_id = ? AND generation_id <= ? AND target_type = 'entity'
         )
       ORDER BY name ASC`
    )
    .all(generationId, sessionId, generationId, sessionId, generationId) as Array<{
    uuid: string;
    name: string;
  }>;
}

export function readEntity(
  sessionId: string,
  generationId: number,
  identifier: string
): EntityView | null {
  const db = getDb();

  let entityUuid = identifier;
  const entityByUuid = db
    .prepare(
      `SELECT uuid FROM entities
       WHERE uuid = ? AND session_id = ? AND created_generation_id <= ?`
    )
    .get(identifier, sessionId, generationId) as EntityRecord | undefined;

  if (!entityByUuid) {
    const row = db
      .prepare(
        `SELECT e.uuid FROM entities e
         WHERE e.session_id = ? AND e.created_generation_id <= ?
         AND (
           SELECT name FROM entity_names
           WHERE entity_uuid = e.uuid AND generation_id <= ?
           ORDER BY generation_id DESC, id DESC
           LIMIT 1
         ) = ?
         LIMIT 1`
      )
      .get(sessionId, generationId, generationId, identifier) as
      | { uuid: string }
      | undefined;
    if (!row) return null;
    entityUuid = row.uuid;
  }

  const deleted = db
    .prepare(
      `SELECT 1 FROM deletions
       WHERE session_id = ? AND generation_id <= ? AND target_type = 'entity' AND target_id = ?
       LIMIT 1`
    )
    .get(sessionId, generationId, entityUuid) as { 1: 1 } | undefined;
  if (deleted) return null;

  const nameRow = db
    .prepare(
      `SELECT name FROM entity_names
       WHERE entity_uuid = ? AND generation_id <= ?
       ORDER BY generation_id DESC, id DESC
       LIMIT 1`
    )
    .get(entityUuid, generationId) as { name: string } | undefined;
  if (!nameRow) return null;

  const observations = db
    .prepare(
      `SELECT * FROM entity_observations
       WHERE entity_uuid = ? AND generation_id <= ?
         AND id NOT IN (
           SELECT target_id FROM deletions
           WHERE session_id = ? AND generation_id <= ? AND target_type = 'observation'
         )
       ORDER BY id ASC`
    )
    .all(entityUuid, generationId, sessionId, generationId) as EntityObservationRecord[];

  // Entityを起点とした入出関係をまとめて返すことで、参照時に関係性を見落とさないようにする。
  // 関係の相手Entityが削除済みの場合は参照しないようにして、ワールド情報の整合性を保つ。
  const relations = db
    .prepare(
      `SELECT * FROM relations
       WHERE session_id = ?
         AND generation_id <= ?
         AND id NOT IN (
           SELECT target_id FROM deletions
           WHERE session_id = ? AND generation_id <= ? AND target_type = 'relation'
         )
         AND from_entity_uuid NOT IN (
           SELECT target_id FROM deletions
           WHERE session_id = ? AND generation_id <= ? AND target_type = 'entity'
         )
         AND to_entity_uuid NOT IN (
           SELECT target_id FROM deletions
           WHERE session_id = ? AND generation_id <= ? AND target_type = 'entity'
         )
         AND (from_entity_uuid = ? OR to_entity_uuid = ?)
       ORDER BY id ASC`
    )
    .all(
      sessionId,
      generationId,
      sessionId,
      generationId,
      sessionId,
      generationId,
      sessionId,
      generationId,
      entityUuid,
      entityUuid
    ) as RelationRecord[];

  return {
    uuid: entityUuid,
    name: nameRow.name,
    observations,
    relations,
  };
}

function findActiveEntityUuidByName(
  sessionId: string,
  generationId: number,
  name: string
) {
  const db = getDb();
  // 現世代で有効なEntity名だけを対象にして一意性を判断するための補助関数。
  const row = db
    .prepare(
      `SELECT e.uuid FROM entities e
       WHERE e.session_id = ?
         AND e.created_generation_id <= ?
         AND e.uuid NOT IN (
           SELECT target_id FROM deletions
           WHERE session_id = ? AND generation_id <= ? AND target_type = 'entity'
         )
         AND (
           SELECT name FROM entity_names
           WHERE entity_uuid = e.uuid AND generation_id <= ?
           ORDER BY generation_id DESC, id DESC
           LIMIT 1
         ) = ?
       LIMIT 1`
    )
    .get(sessionId, generationId, sessionId, generationId, generationId, name) as
    | { uuid: string }
    | undefined;
  return row?.uuid ?? null;
}

export function createRelation(
  sessionId: string,
  generationId: number,
  fromEntityUuid: string,
  toEntityUuid: string,
  relation: string
) {
  const db = getDb();
  const result = db
    .prepare(
      `INSERT INTO relations (session_id, from_entity_uuid, to_entity_uuid, relation, generation_id)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(sessionId, fromEntityUuid, toEntityUuid, relation.trim(), generationId);
  return Number(result.lastInsertRowid);
}

export function deleteRelation(
  sessionId: string,
  generationId: number,
  relationId: number
) {
  const db = getDb();
  db.prepare(
    `INSERT INTO deletions (session_id, generation_id, target_type, target_id)
     VALUES (?, ?, 'relation', ?)`
  ).run(sessionId, generationId, String(relationId));
}

export function updateRelations(
  sessionId: string,
  generationId: number,
  updates: Array<{
    id: number;
    fromEntityUuid: string;
    toEntityUuid: string;
    relation: string;
  }>
) {
  const db = getDb();
  const selectRelation = db.prepare(
    `SELECT id FROM relations
     WHERE id = ? AND session_id = ?`
  );
  const insertDeletion = db.prepare(
    `INSERT INTO deletions (session_id, generation_id, target_type, target_id)
     VALUES (?, ?, 'relation', ?)`
  );
  const insertRelation = db.prepare(
    `INSERT INTO relations (session_id, from_entity_uuid, to_entity_uuid, relation, generation_id)
     VALUES (?, ?, ?, ?, ?)`
  );

  db.transaction(() => {
    for (const update of updates) {
      const trimmedRelation = update.relation.trim();
      if (!trimmedRelation) continue;
      const existing = selectRelation.get(update.id, sessionId) as
        | { id: number }
        | undefined;
      if (!existing) {
        throw new Error("Relation not found");
      }
      // 世代管理で更新履歴を保持するため、古いRelationを削除扱いにして新規作成する。
      insertDeletion.run(sessionId, generationId, String(update.id));
      insertRelation.run(
        sessionId,
        update.fromEntityUuid,
        update.toEntityUuid,
        trimmedRelation,
        generationId
      );
    }
  })();
}

export function listRelations(sessionId: string, generationId: number) {
  const db = getDb();
  // 削除済みEntityに紐付くRelationを除外し、UIや検索の表示崩れを防ぐ。
  return db
    .prepare(
      `SELECT * FROM relations
       WHERE session_id = ?
         AND generation_id <= ?
         AND id NOT IN (
           SELECT target_id FROM deletions
           WHERE session_id = ? AND generation_id <= ? AND target_type = 'relation'
         )
         AND from_entity_uuid NOT IN (
           SELECT target_id FROM deletions
           WHERE session_id = ? AND generation_id <= ? AND target_type = 'entity'
         )
         AND to_entity_uuid NOT IN (
           SELECT target_id FROM deletions
           WHERE session_id = ? AND generation_id <= ? AND target_type = 'entity'
         )
       ORDER BY id ASC`
    )
    .all(
      sessionId,
      generationId,
      sessionId,
      generationId,
      sessionId,
      generationId,
      sessionId,
      generationId
    ) as RelationRecord[];
}

export function readRelation(
  sessionId: string,
  generationId: number,
  relationId: number
) {
  const db = getDb();
  // 削除済みRelationを参照しないことで、誤った更新や削除を防ぐ。
  const row = db
    .prepare(
      `SELECT * FROM relations
       WHERE session_id = ? AND id = ? AND generation_id <= ?
         AND id NOT IN (
           SELECT target_id FROM deletions
           WHERE session_id = ? AND generation_id <= ? AND target_type = 'relation'
         )
       LIMIT 1`
    )
    .get(sessionId, relationId, generationId, sessionId, generationId) as
    | RelationRecord
    | undefined;
  return row ?? null;
}

export function searchChatHistory(
  sessionId: string,
  generationId: number,
  query: string
) {
  const db = getDb();
  const pattern = `%${query}%`;
  // イントロが検索対象に混ざると意図しない回答になるため、履歴検索から除外する。
  return db
    .prepare(
      `SELECT * FROM messages
       WHERE session_id = ? AND generation_id <= ?
         AND id NOT IN (
           SELECT user_message_id FROM session_intros
           WHERE session_id = ? AND user_message_id IS NOT NULL
         )
         AND id NOT IN (
           SELECT assistant_message_id FROM session_intros
           WHERE session_id = ? AND assistant_message_id IS NOT NULL
         )
         AND id NOT IN (
           SELECT edited_from_id FROM messages
           WHERE session_id = ? AND generation_id <= ? AND edited_from_id IS NOT NULL
         )
         AND id NOT IN (
           SELECT target_id FROM deletions
           WHERE session_id = ? AND generation_id <= ? AND target_type = 'message'
         )
         AND content LIKE ?
       ORDER BY created_at ASC`
    )
    .all(
      sessionId,
      generationId,
      sessionId,
      sessionId,
      sessionId,
      generationId,
      sessionId,
      generationId,
      pattern
    ) as MessageRecord[];
}

export function searchKnowledgeGraph(
  sessionId: string,
  generationId: number,
  query: string
) {
  const db = getDb();
  const pattern = `%${query}%`;

  const entityMatches = db
    .prepare(
      `SELECT e.uuid,
        (
          SELECT name FROM entity_names
          WHERE entity_uuid = e.uuid AND generation_id <= ?
          ORDER BY generation_id DESC, id DESC
          LIMIT 1
        ) AS name
       FROM entities e
       WHERE e.session_id = ?
         AND e.created_generation_id <= ?
         AND e.uuid NOT IN (
           SELECT target_id FROM deletions
           WHERE session_id = ? AND generation_id <= ? AND target_type = 'entity'
         )
         AND (
           (
             SELECT name FROM entity_names
             WHERE entity_uuid = e.uuid AND generation_id <= ?
             ORDER BY generation_id DESC, id DESC
             LIMIT 1
           ) LIKE ?
         )
       ORDER BY name ASC`
    )
    .all(
      generationId,
      sessionId,
      generationId,
      sessionId,
      generationId,
      generationId,
      pattern
    ) as Array<{ uuid: string; name: string }>;

  // 削除済みEntityに紐づく観察が検索結果に混ざると誤解の元になるため、Entity削除も考慮して除外する。
  const observationMatches = db
    .prepare(
      `SELECT eo.* FROM entity_observations eo
       JOIN entities e ON e.uuid = eo.entity_uuid
       WHERE e.session_id = ?
         AND eo.generation_id <= ?
         AND eo.content LIKE ?
         AND eo.id NOT IN (
           SELECT target_id FROM deletions
           WHERE session_id = ? AND generation_id <= ? AND target_type = 'observation'
         )
         AND e.uuid NOT IN (
           SELECT target_id FROM deletions
           WHERE session_id = ? AND generation_id <= ? AND target_type = 'entity'
         )
       ORDER BY eo.id ASC`
    )
    .all(
      sessionId,
      generationId,
      pattern,
      sessionId,
      generationId,
      sessionId,
      generationId
    ) as EntityObservationRecord[];

  // Relationの相手Entityが削除済みの場合は、検索でもRelationを返さずワールド整合性を保つ。
  const relationMatches = db
    .prepare(
      `SELECT * FROM relations
       WHERE session_id = ? AND generation_id <= ? AND relation LIKE ?
         AND id NOT IN (
           SELECT target_id FROM deletions
           WHERE session_id = ? AND generation_id <= ? AND target_type = 'relation'
         )
         AND from_entity_uuid NOT IN (
           SELECT target_id FROM deletions
           WHERE session_id = ? AND generation_id <= ? AND target_type = 'entity'
         )
         AND to_entity_uuid NOT IN (
           SELECT target_id FROM deletions
           WHERE session_id = ? AND generation_id <= ? AND target_type = 'entity'
         )
       ORDER BY id ASC`
    )
    .all(
      sessionId,
      generationId,
      pattern,
      sessionId,
      generationId,
      sessionId,
      generationId,
      sessionId,
      generationId
    ) as RelationRecord[];

  return {
    entities: entityMatches,
    observations: observationMatches,
    relations: relationMatches,
  };
}
