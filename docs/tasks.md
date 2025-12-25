# タスク一覧

これからやらなくてはならない作業の一覧。

- 各タスクは1コミットに相当する作業範囲としてください。
- それぞれのタスクはh2レベルの見出しと、具体的で詳細な作業内容を記載してください。
- 各タスクには、目的、変更すべき内容、テストすべき内容、の3つを含めてください。
- このタスク一覧に従って作業するときは、1タスクが終わるごとにタスク一覧からそのセクションを削除して、作業内容と共にコミットしてください。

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

## Prettier を導入する

- 目的: ソースコードのフォーマットを整えて、git diffで余計な差分が出づらいようにする。
- 変更: `package.json` にprettierを設定する。
- 変更: prettierの設定をセットアップする。
- 変更: `npm run format` でフォーマットが走るようにする。
- 注意: `npm run format` の準備が出来た段階で一度コミットして、そのあとフォーマッターを実行してからもう一度コミットしてください。
