import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import { schemaStatements } from "./schema";

// 環境変数が未設定の場合でも、ローカル実行で迷わないように固定のDB名を使う。
export const DEFAULT_DB_PATH = "data/gamebooklm.sqlite";

let db: Database.Database | null = null;

// 外部設定でDBパスを差し替えられるようにしつつ、空文字は設定ミスとみなして既定値に戻す。
export function resolveDbPath() {
  const envPath = process.env.GAMEBOOKLM_DB_PATH;
  return envPath && envPath.trim().length > 0 ? envPath : DEFAULT_DB_PATH;
}

// SQLiteファイルの格納先が無ければ作成し、初回起動でも起動失敗を避ける。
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
