# RPG-LM 実装タスク

このドキュメントは `docs/requirements.md` と `docs/architecture.md` を実装に落とすための具体的タスク一覧。

## 0. 事前準備

- 依存関係の確認と整理
  - `package.json` に Vitest/Playwright 追加計画を立てる。
  - LLMモック用の抽象化レイヤをどこに置くか決定。

## 1. データ層 (SQLite)

- スキーマ設計の確定
  - `sessions`, `generations`, `messages`, `scene_state`, `tasks`, `entities`, `entity_observations`, `relations`, `deletions` を確定。
  - `entities.name` のセッション単位ユニーク制約を付与。
  - `generations.parent_id` の参照整合性を設定。

- SQLite 接続実装
  - `lib/db/index.ts` に接続初期化とクライアント生成。
  - DBファイルの保存先を `data/rpglm.sqlite` に固定。

- クエリ実装
  - `lib/db/queries.ts` に CRUD を作成。
  - 世代管理に対応した取得クエリ (削除反映、最新編集優先) を用意。
  - `rollback` 用に `sessions.current_generation_id` 更新クエリを用意。

- モデル型定義
  - `lib/types/models.ts` にテーブル型を集約。

## 2. エージェント層

- 基本構成の作成
  - `lib/agents/narrator.ts` を実装。
  - `lib/agents/searcher.ts` を実装。
  - `lib/agents/archivist.ts` を実装。

- ツール定義
  - `lib/ai/tools.ts` に `search`, `dice_roll`, `update_scene`, `update_tasks` を実装。
  - DBアクセスと紐付け、世代管理に対応。

- プロンプト設計
  - Narrator: 未知の固有名詞は必ず `search` を使う指示を追加。
  - Searcher: 情報が無い場合「情報が記録されていない」を返す指示を追加。
  - Archivist: 重複/矛盾回避、全情報記録の指示を追加。

## 3. API / Server Actions

- Route Handler 実装
  - `app/api/chat/route.ts` で Narrator のストリーミング生成。
  - `app/api/search/route.ts` で Searcher の問い合わせ。
  - `app/api/rollback/route.ts` で世代の巻き戻し処理。

- Server Actions 実装
  - セッション: `createSession`, `renameSession`, `deleteSession`
  - ストーリー: `editMessage`, `rollbackToMessage`
  - ワールド: `createEntity`, `editEntity`, `deleteEntity`, `createRelation`, `deleteRelation`

## 4. UI / 画面実装

- 開始画面 (`/`)
  - `SessionList` + `SessionCard` の実装。
  - `NewSessionModal` で新規セッション入力。
  - セッション削除/リネーム操作を実装。

- ゲーム画面 (`/session/[sessionId]`)
  - `TabBar` でストーリー/ワールド切替。
  - `StoryPanel`:
    - `ChatThread` (履歴表示)
    - `ChatComposer` (入力フォーム)
    - `MessageItem` (編集/巻き戻し)
  - `WorldPanel`:
    - `EntityList`, `EntityDetail`
    - `RelationList`
    - `GraphEditor`

- UI挙動
  - チャットはストリーミング表示。
  - 編集は新しい世代に保存。
  - 巻き戻し操作は `sessions.current_generation_id` を更新して全タブに反映。

## 5. 世代管理 (ロジック)

- `lib/session/generations.ts` を実装。
  - 新規 generation 作成。
  - parent/child 追跡。
  - 巻き戻し用 API。

- 世代適用ロジック
  - メッセージ取得時は削除/編集履歴を反映。
  - Entity/Relation 取得時は `deletions` を反映。

## 6. テスト

- Vitest
  - `lib/` の純粋ロジックをユニットテスト。
  - DB操作を統合テスト。
  - LLM部分はモック化し、決定論的な応答で検証。

- Playwright
  - 開始画面〜セッション開始までの導線。
  - ストーリー進行 + チャット編集。
  - 巻き戻し操作とワールド連動。
  - LLM部分はモック応答に差し替え。

## 7. 運用/仕上げ

- 環境変数
  - Grok API キー、DBパスなどを `.env.local` に定義。

- 実行/デプロイ
  - 自宅サーバーでの `next build` / `next start` を確認。

