# RPG-LM 実装タスク（残タスク）

`docs/requirements.md` と現行実装の差分を埋めるための残タスク一覧。

# RPG-LM 実装タスク（残タスク）

`docs/requirements.md` と `docs/architecture.md` の差分を埋めるための残タスク一覧。

## update_tasks を requirements に合わせて拡張する

- 目的: 目標の追加・変更・削除を requirements に合わせて提供する。
- 変更: `lib/ai/tools.ts` の `update_tasks` に update/delete を追加し、削除は `deleteTask` を利用する。
- 変更: tasks 操作の仕様を `docs/requirements.md` に反映する。
- 追加テスト: `tests/ai.tools.narrator.test.ts` を追加し、タスク更新/削除の挙動を検証する。
- テスト: `npm run test` と `npm run lint` を実行する。

## API設計をRESTFULに更新する

- 目的: 実装と整合する RESTFUL な API 設計に揃える。
- 変更: `docs/architecture.md` のAPI設計を GET/POST/PATCH/DELETE の構成で整理する。
- テスト: `npm run test` と `npm run lint` を実行する。

## ファイル/ディレクトリ構成の整合を取る

- 目的: 実装に合わせたシンプルで拡張性の高い構成に統一する。
- 変更: `docs/architecture.md` の構成一覧を現行配置（`app/session/[sessionId]/components`）に合わせて更新する。
- テスト: `npm run test` と `npm run lint` を実行する。

## Server Action 名をシンプルな名称へ統一する

- 目的: 実装とドキュメントの命名を簡潔で直感的に揃える。
- 変更: `app/actions/*.ts` の関数名を整理し、`docs/architecture.md` に反映する。
- 変更: 呼び出し元の修正と、関連テストの更新を行う。
- テスト: `npm run test` と `npm run lint` を実行する。
