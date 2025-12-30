import { DatabaseSync } from "node:sqlite";
import { v7 as uuidv7 } from "uuid";

import type { DB, Session } from "./index";
import * as types from "@/lib/types";

const SESSIONS_SCHEMA = `
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  created_at TEXT NOT NULL
);
`;

const SCENES_SCHEMA = `
CREATE TABLE IF NOT EXISTS scenes (
  session_id TEXT NOT NULL,
  id TEXT PRIMARY KEY,
  location TEXT NOT NULL,
  game_time TEXT NOT NULL,
  FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
);
`;

const GOALS_SCHEMA = `
CREATE TABLE IF NOT EXISTS goals (
  session_id TEXT NOT NULL,
  id TEXT PRIMARY KEY,
  goal TEXT NOT NULL,
  FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
);
`;

const MESSAGES_SCHEMA = `
CREATE TABLE IF NOT EXISTS messages (
  session_id TEXT NOT NULL,
  id TEXT PRIMARY KEY,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
);
`;

export default class SQLiteDB implements DB {
  private db: DatabaseSync;

  constructor(path: string) {
    this.db = new DatabaseSync(path);
    this.db.exec(SESSIONS_SCHEMA);
    this.db.exec(SCENES_SCHEMA);
    this.db.exec(GOALS_SCHEMA);
    this.db.exec(MESSAGES_SCHEMA);
  }

  async createSession(
    title: string,
    location: types.Location,
    gameTime: types.GameTime,
    goal: string,
  ): Promise<Session> {
    const id = uuidv7();
    const now = new Date().toISOString();

    this.db
      .prepare(
        `
      INSERT INTO sessions (id, title, created_at)
      VALUES (?, ?, ?)
    `,
      )
      .run(id, title, now);
    this.db
      .prepare(
        `
      INSERT INTO scenes (session_id, id, location, game_time)
      VALUES (?, ?, ?, ?)
    `,
      )
      .run(id, uuidv7(), location, gameTime);
    this.db
      .prepare(
        `
      INSERT INTO goals (session_id, id, goal)
      VALUES (?, ?, ?)
    `,
      )
      .run(id, uuidv7(), goal);

    return new SQLiteSession(this.db, id);
  }

  async getSession(sessionId: types.UUID): Promise<Session> {
    const stmt = this.db.prepare(`SELECT id FROM sessions WHERE id = ?`);
    const row = stmt.get(sessionId);
    if (!row) {
      throw new Error(`Session not found: ${sessionId}`);
    }
    return new SQLiteSession(this.db, sessionId);
  }

  async listSessions(): Promise<types.SessionMetadata[]> {
    const stmt = this.db.prepare(`
      SELECT
        id,
        title,
        (SELECT location FROM scenes WHERE session_id = sessions.id ORDER BY id DESC LIMIT 1) AS location,
        (SELECT game_time FROM scenes WHERE session_id = sessions.id ORDER BY id DESC LIMIT 1) AS gameTime,
        (SELECT goal FROM goals WHERE session_id = sessions.id ORDER BY id DESC LIMIT 1) AS goal,
        created_at AS createdAt,
        (SELECT MAX(created_at) FROM messages WHERE session_id = sessions.id) AS updatedAt
      FROM sessions
      ORDER BY updatedAt ASC
    `);
    const rows = stmt.all();

    return rows.map((row) => {
      if (!types.isSessionMetadata(row)) {
        throw new Error("Invalid session row from database");
      }
      return row;
    });
  }
}

class SQLiteSession implements Session {
  constructor(
    private db: DatabaseSync,
    private sessionId: types.UUID,
  ) {}

  async listMessages(): Promise<types.Message[]> {
    const sql = `
      SELECT id, content
      FROM messages
      WHERE session_id = ?
      ORDER BY id ASC
    `;

    const stmt = this.db.prepare(sql);
    const rows = stmt.all(this.sessionId);

    return rows.map((row) => {
      let content: Record<string, unknown>;
      try {
        content = JSON.parse(row.content as string);
      } catch (error) {
        throw new Error("Invalid message content from database", {
          cause: error,
        });
      }

      const message = {
        id: row.id,
        ...content,
      };

      if (!types.isMessage(message)) {
        throw new Error("Invalid message row from database");
      }
      return message;
    });
  }

  async getMetadata(): Promise<types.SessionMetadata> {
    const stmt = this.db.prepare(`
      SELECT
        id,
        title,
        (SELECT location FROM scenes WHERE session_id = sessions.id ORDER BY id DESC LIMIT 1) AS location,
        (SELECT game_time FROM scenes WHERE session_id = sessions.id ORDER BY id DESC LIMIT 1) AS gameTime,
        (SELECT goal FROM goals WHERE session_id = sessions.id ORDER BY id DESC LIMIT 1) AS goal,
        created_at AS createdAt,
        (SELECT MAX(created_at) FROM messages WHERE session_id = sessions.id) AS updatedAt
      FROM sessions
      WHERE id = ?
    `);
    const row = stmt.get(this.sessionId);

    if (!types.isSessionMetadata(row)) {
      throw new Error(`Invalid session metadata: ${this.sessionId}`);
    }

    return row;
  }

  async addMessage(...messages: types.Message[]): Promise<void> {
    const stmt = this.db.prepare(`
      INSERT INTO messages (session_id, id, content, created_at)
      VALUES (?, ?, ?, ?)
    `);

    const baseTime = Date.now();
    for (const msg of messages) {
      const content = JSON.stringify(msg);
      const messageId = msg.id ? msg.id : uuidv7();
      const createdAt = new Date(baseTime).toISOString();

      stmt.run(this.sessionId, messageId, content, createdAt);
    }
  }

  async setScene(
    location: types.Location,
    gameTime: types.GameTime,
  ): Promise<void> {
    // 場所と時間を記録する。
    // 将来的にロールバックに対応できるように、履歴として保存する。
    const stmt = this.db.prepare(`
      INSERT INTO scenes (session_id, id, location, game_time)
      VALUES (?, ?, ?, ?)
    `);
    stmt.run(this.sessionId, uuidv7(), location, gameTime);
  }

  async setGoal(goal: string): Promise<void> {
    // ゲームの最終目標を記録する。
    // 将来的にロールバックに対応できるように、履歴として保存する。
    const stmt = this.db.prepare(`
      INSERT INTO goals (session_id, id, goal)
    `);
    stmt.run(this.sessionId, uuidv7(), goal);
  }
}
