import { DatabaseSync } from "node:sqlite";
import { v7 as uuidv7 } from "uuid";

import type { DB, Session } from "./index";
import * as types from "@/lib/types";

const SESSIONS_SCHEMA = `
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  location TEXT NOT NULL,
  game_time TEXT NOT NULL,
  goal TEXT NOT NULL,
  created_at TEXT NOT NULL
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

const MESSAGES_INDEXES = `
  CREATE INDEX IF NOT EXISTS idx_messages_session_id ON messages(session_id);
  CREATE INDEX IF NOT EXISTS idx_messages_session_created_at ON messages(session_id, id);
`;

export default class SQLiteDB implements DB {
  private db: DatabaseSync;

  constructor(path: string) {
    this.db = new DatabaseSync(path);
    this.db.exec(SESSIONS_SCHEMA);
    this.db.exec(MESSAGES_SCHEMA);
    this.db.exec(MESSAGES_INDEXES);
  }

  async createSession(
    title: string,
    location: types.Location,
    gameTime: types.GameTime,
    goal: string,
  ): Promise<Session> {
    const id = uuidv7();
    const now = new Date().toISOString();

    const stmt = this.db.prepare(`
      INSERT INTO sessions (id, title, location, game_time, goal, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    stmt.run(id, title, location, gameTime, goal, now);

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
        location,
        game_time AS gameTime,
        goal,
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
        location,
        game_time AS gameTime,
        goal,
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

  async setLocation(location: types.Location): Promise<void> {
    const stmt = this.db.prepare(`
      UPDATE sessions SET location = ? WHERE id = ?
    `);
    stmt.run(location, this.sessionId);
  }

  async setGameTime(gameTime: types.GameTime): Promise<void> {
    const stmt = this.db.prepare(`
      UPDATE sessions SET game_time = ? WHERE id = ?
    `);
    stmt.run(gameTime, this.sessionId);
  }

  async setGoal(goal: string): Promise<void> {
    const stmt = this.db.prepare(`
      UPDATE sessions SET goal = ? WHERE id = ?
    `);
    stmt.run(goal, this.sessionId);
  }
}
