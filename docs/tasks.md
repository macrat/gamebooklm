# タスク一覧

これからやらなくてはならない作業の一覧。

- 各タスクは1コミットに相当する作業範囲としてください。
- それぞれのタスクはh2レベルの見出しと、具体的で詳細な作業内容を記載してください。
- 各タスクには、目的、変更すべき内容、テストすべき内容、の3つを含めてください。
- このタスク一覧に従って作業するときは、1タスクが終わるごとにタスク一覧からそのセクションを削除して、作業内容と共にコミットしてください。

## /api/chat ルートのユニットテスト追加

目的: ストリーミング経路とエラー時の挙動を保証し、チャット送信の回帰を防ぐ。
変更すべき内容: `tests` に `app/api/chat/route.ts` 向けのテストを追加し、正常系(SSEでtoken/status/doneを送る)と異常系(リクエスト不備、セッション不在、Narrator/Archivist失敗時の扱い)を検証する。
テストすべき内容: `npm run test` で追加したユニットテストを含む全体テスト、`npm run lint`、`npm run format`。

## /api/chat の非ストリーミング分岐削除

目的: 実運用で未使用のフォールバックを削除し、API実装をストリーミングに一本化する。
変更すべき内容: `app/api/chat/route.ts` の JSON 返却ルートを削除し、`Accept: text/event-stream` 前提のSSE処理のみを残す。必要ならクライアント側の取り扱いも整理する。
テストすべき内容: `npm run test`、`npm run lint`、`npm run format`。

## デッドコード削除: getMessageById の未使用関数

目的: リポジトリ内で参照されていないDBクエリを削除し、API利用が内部に限定される前提に揃える。
変更すべき内容: `lib/db/queries.ts:267` の `getMessageById` は参照箇所が無いため削除し、関連するコメントやテストを調整する。
テストすべき内容: `npm run test`、`npm run lint`、`npm run format`。

## デッドコード削除: LlmResult の未使用型

目的: リポジトリ内で参照されていない型定義を削除し、AIクライアント周りの見通しを良くする。
変更すべき内容: `lib/ai/client.ts:22` の `LlmResult` は参照箇所が無いため削除し、型の利用前提に合わせて返り値の型注釈を整理する。
テストすべき内容: `npm run test`、`npm run lint`、`npm run format`。

## デッドコード削除: GenerationRecord の未使用型

目的: リポジトリ内で参照されていないモデル型を削除し、型定義の見通しを良くする。
変更すべき内容: `lib/types/models.ts:19` の `GenerationRecord` は参照箇所が無いため削除する。
テストすべき内容: `npm run test`、`npm run lint`、`npm run format`。

## デッドコード削除: EntityNameRecord の未使用型

目的: リポジトリ内で参照されていないモデル型を削除し、型定義の見通しを良くする。
変更すべき内容: `lib/types/models.ts:62` の `EntityNameRecord` は参照箇所が無いため削除する。
テストすべき内容: `npm run test`、`npm run lint`、`npm run format`。

## デッドコード削除: DeletionRecord の未使用型

目的: リポジトリ内で参照されていないモデル型を削除し、型定義の見通しを良くする。
変更すべき内容: `lib/types/models.ts:85` の `DeletionRecord` は参照箇所が無いため削除する。
テストすべき内容: `npm run test`、`npm run lint`、`npm run format`。

## StoryPanel の送信成功・編集・巻き戻しフローのテスト追加

目的: ストーリー送信成功時のUI反映と編集/削除/巻き戻し操作が正しくAPI連携できることを保証する。
変更すべき内容: `tests` に `app/session/[sessionId]/components/StoryPanel.tsx` の成功パス(SSEのtoken/done)と、`updateMessage`/`updateIntroMessage`/`deleteMessage`/`rollbackToGeneration` が期待通りのAPIリクエストを投げることを確認するテストを追加する。
テストすべき内容: `npm run test` で追加したユニットテストを含む全体テスト、`npm run lint`、`npm run format`。

## 主要UIコンポーネントの追加テスト (SessionShell/SessionList/ChatComposer)

目的: タブ切り替えや空状態表示など、基本UI操作の回帰を検知できる状態にする。
変更すべき内容: `tests` に `components/SessionList.tsx` の空状態と一覧描画、`app/session/[sessionId]/components/SessionShell.tsx` のタブ切り替え、`ChatComposer` の入力/送信動作を検証するテストを追加する。
テストすべき内容: `npm run test` で追加したユニットテストを含む全体テスト、`npm run lint`、`npm run format`。

## AIツール未カバー領域のユニットテスト追加

目的: Narrator/Archivistツールの未検証操作の挙動を保証し、LLM連携ロジックの回帰を防ぐ。
変更すべき内容: `tests` に `lib/ai/tools.ts` の `dice_roll`/`update_scene`、`create_entity`/`rename_entity`/`add_observations`/`update_observations`/`remove_observations`、`update_relations` の正常系・異常系(重複や空入力)を検証するテストを追加する。
テストすべき内容: `npm run test` で追加したユニットテストを含む全体テスト、`npm run lint`、`npm run format`。

## テストの環境変数依存を排除

目的: 環境変数の有無や値によってテスト結果や警告出力が変わらないようにし、テスト実行の再現性を保証する。
変更すべき内容: テスト実行時に必要な環境変数を固定する仕組みを追加し、未設定時に警告やエラーが出る箇所はテスト内で明示的にモック/設定する。`XAI_API_KEY` などの設定有無で挙動が変わる処理は、テスト専用の環境設定やセットアップで統一する。
テストすべき内容: `npm run test`、`npm run lint`、`npm run format`。
