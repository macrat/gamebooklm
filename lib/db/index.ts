import * as types from "@/lib/types";
import SQLiteDB from "./sqlite";

/**
 * データベースのインターフェース。
 */
export interface DB {
  /**
   * セッションを作成する。
   *
   * @param title セッションのタイトル。
   * @param location - ゲーム開始時点での場所の名前。
   * @param gameTime - ゲーム開始時点でのゲーム内時間。
   * @param goal - セッションの最終目標。
   * @return 作成されたセッションを操作するためのオブジェクト。
   */
  createSession(
    title: string,
    location: types.Location,
    gameTime: types.GameTime,
    goal: string,
  ): Promise<Session>;

  /**
   * 既存のセッションを取得する。
   */
  getSession(sessionId: types.UUID): Promise<Session>;

  /**
   * セッション一覧を取得する。
   */
  listSessions(): Promise<types.SessionMetadata[]>;
}

export interface Session {
  getMetadata(): Promise<types.SessionMetadata>;
  listMessages(): Promise<types.Message[]>;
  addMessage(...messages: types.Message[]): Promise<void>;
  setLocation(location: types.Location): Promise<void>;
  setGameTime(gameTime: types.GameTime): Promise<void>;
  setGoal(goal: string): Promise<void>;
}

const dbInstances: { [url: string]: DB } = {};

export async function connectDB(url: string): Promise<DB> {
  if (url === "memory://") {
    return new SQLiteDB(":memory:");
  } else if (url.startsWith("sqlite://")) {
    const path = url.slice("sqlite://".length);
    dbInstances[url] = dbInstances[url] || new SQLiteDB(path);
    return dbInstances[url];
  } else {
    throw new Error(`Unsupported database URL: ${url}`);
  }
}

export async function defaultDB(): Promise<DB> {
  const url = process.env.DATABASE_URL || "memory://";
  return connectDB(url);
}
