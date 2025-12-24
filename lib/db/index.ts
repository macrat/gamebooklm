import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import { schemaStatements } from "./schema";

const DEFAULT_DB_PATH = "data/rpglm.sqlite";

let db: Database.Database | null = null;

function resolveDbPath() {
  const envPath = process.env.RPG_LM_DB_PATH;
  return envPath && envPath.trim().length > 0 ? envPath : DEFAULT_DB_PATH;
}

function ensureDirectory(filePath: string) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function getDb() {
  if (db) return db;

  const dbPath = resolveDbPath();
  ensureDirectory(dbPath);
  db = new Database(dbPath);

  for (const statement of schemaStatements) {
    db.prepare(statement).run();
  }

  return db;
}

export function closeDb() {
  if (!db) return;
  db.close();
  db = null;
}
