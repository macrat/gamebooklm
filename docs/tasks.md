# RPG-LM 実装タスク（残タスク）

`docs/requirements.md` と現行実装の差分を埋めるための残タスク一覧。

## 1. ナレッジグラフ整合性

- Entity名の一意性をセッション単位で担保する
  - `createEntity`/`renameEntity` に重複チェックを追加。
  - World API/Archivist からの生成でも同じルールを適用。
  - 重複時のエラーをユニットテストで検証。

- `read_entity` が関連Relationを返すように拡張
  - `EntityView` に relations を追加。
  - `readEntity` のSQLで入出関係の Relation を抽出。
  - Searcher の参照出力を更新しテスト追加。

## 2. 観察(Observations)更新機能

- `update_observations` 相当の更新ロジックを追加
  - DB層: 観察内容の更新方式（新テーブル/削除+再追加）を決定し実装。
  - API: 観察更新エンドポイント追加。
  - UI: Worldタブで観察の編集UIを追加。
  - テスト: 更新/巻き戻し時の挙動を検証。

## 3. Relation の更新機能

- `update_relations` 相当の更新ロジックを追加
  - DB層: Relationの更新方式（新テーブル/削除+再追加）を決定し実装。
  - API: Relation更新エンドポイント追加。
  - UI: WorldタブでRelationの編集UIを追加。
  - テスト: 更新/巻き戻し時の挙動を検証。

## 4. Searcher/Archivist のツール利用

- Searcher用ツールを明示的に実装
  - `search_chat_history` / `search_knowledge_graph` / `read_entity` をツール化。
  - Searcherがツールを使って回答を構成するフローに更新。
  - 「情報が記録されていない」応答の条件をテスト。

- Archivist用ツールを明示的に実装
  - `create_entity` / `rename_entity` / `add_observations` / `remove_observations` / `update_observations`
  - `add_relations` / `remove_relations` / `update_relations`
  - Archivistがツールを使って更新するフローに更新。
  - 重複/矛盾回避のテストを追加。

## 5. OpenAI Agents SDK の導入

- エージェント実装に OpenAI Agents SDK を組み込み
  - Narrator/Searcher/Archivist の生成フローを Agents SDK に寄せる。
  - 既存の Vercel AI SDK 連携を維持しつつ最小限の差し替え方針を決定。
  - 影響範囲のテスト（ユニット/E2E）を実施。
