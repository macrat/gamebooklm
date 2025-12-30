/**
 * UUID v7 形式の文字列を表す型エイリアス。
 */
export type UUID = string;

/**
 * すべてのメッセージに共通する基本的なプロパティ。
 */
interface BaseMessage {
  id?: UUID;
  role: "user" | "assistant" | "system" | "tool";
}

/**
 * SystemMessage は、システムからのメッセージを表す。
 * システムメッセージは、ゲームのルールや設定を伝えるために使用される。
 */
export interface SystemMessage {
  id?: UUID;
  role: "system";

  text: string;
}

/**
 * TextMessage は、通常のテキストメッセージを表す。
 */
export interface TextMessage {
  id?: UUID;
  role: "user" | "assistant";

  text: string;
}

/**
 * ToolCallMessage は、ツールの呼び出しを表す。
 */
export interface ToolCallMessage {
  id?: UUID;
  role: "assistant";

  toolCall: {
    id: string;
    name: string;
    input: Record<string, unknown>;
  };
}

/**
 * ToolResultMessage は、ツールの実行結果を表す。
 */
export interface ToolResultMessage {
  id?: UUID;
  role: "tool";

  toolResult: {
    id: string;
    name: string;
    output: Record<string, unknown>;
  };
}

/**
 * Message は、セッション内でやり取りされるメッセージを表す。
 */
export type Message = BaseMessage &
  (SystemMessage | TextMessage | ToolCallMessage | ToolResultMessage);

function isObject(obj: unknown): obj is Record<string, unknown> {
  return typeof obj === "object" && obj !== null;
}

/**
 * 任意のオブジェクトが Message 型に適合しているかを判定する型ガード関数。
 */
export function isMessage(obj: unknown): obj is Message {
  if (!isObject(obj)) {
    return false;
  }

  if (!("id" in obj) || typeof obj["id"] !== "string") {
    return false;
  }

  if (!("role" in obj)) {
    return false;
  }

  if (
    !["user", "assistant", "system", "tool"].includes(obj["role"] as string)
  ) {
    return false;
  }

  // TODO: 開発中は要件がすぐ変わるので一旦雑な実装にした。あとできちんとしたバリデーションを追加する。

  return true;
}

export interface ChunkedTextMessage {
  id: UUID;
  role: "assistant";
  delta: {
    text: string;
  };
}

/**
 * ChunkedMessage は、AIアシスタントからの部分的な応答を表す。
 * ストリーミング応答で使用される。
 */
export type ChunkedMessage = {
  id: UUID;
} & (ChunkedTextMessage | ToolCallMessage | ToolResultMessage);

/**
 * ゲーム内の場所を表す型エイリアス。
 * 具体的には、「森の中」「城の大広間」などの文字列を想定している。
 */
export type Location = string;

/**
 * ゲーム内の時間を表す型エイリアス。
 * 具体的には、「午前10時」「夜の帳が下りる頃」などの文字列を想定している。
 */
export type GameTime = string;

/**
 * SessionMetadata は、ゲームセッションのメタデータを表す。
 */
export interface SessionMetadata {
  id: UUID;
  title: string; // ユーザーが設定したセッションのタイトル
  location: Location; // ゲーム内の場所
  gameTime: GameTime; // ゲーム内の時間
  goal: string; // セッションの最終目標
  createdAt: string;
  updatedAt: string;
}

/**
 * 任意のオブジェクトが SessionMetadata 型に適合しているかを判定する型ガード関数。
 */
export function isSessionMetadata(obj: unknown): obj is SessionMetadata {
  if (!isObject(obj)) {
    return false;
  }

  const requiredFields = [
    "id",
    "title",
    "location",
    "gameTime",
    "goal",
    "createdAt",
    "updatedAt",
  ];
  for (const field of requiredFields) {
    if (!(field in obj) || typeof obj[field] !== "string") {
      return false;
    }
  }

  return true;
}
