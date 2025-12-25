# RPG-LM 実装タスク（残タスク）

`docs/requirements.md` と現行実装の差分を埋めるための残タスク一覧。

## LLMストリーミング基盤を追加する

## SSEチャットAPIを実装する

## エージェント状態イベントを発火できるようにする

- 目的: Narrator/Searcher/Archivist の進行状況をUIに流せるようにする。
- 変更: `lib/agents/narrator.ts` と `lib/agents/searcher.ts` と `lib/agents/archivist.ts` に状態コールバック引数を追加し、開始/完了のタイミングで通知する。
- 変更: `lib/ai/tools.ts` の `buildNarratorTools` に状態コールバックを渡し、`search` ツール実行前後で Searcher 状態を通知する。
- 追加テスト: `tests/agents.status.test.ts` を追加し、状態イベントの順序と内容を検証する。
- テスト: `npm run test` と `npm run lint` を実行する。

## ストーリー画面でSSEを購読し、状態を可視化する

- 目的: Narratorのストリーミング出力とエージェント状態をリアルタイムに表示する。
- 変更: `app/session/[sessionId]/components/StoryPanel.tsx` をSSE購読に切り替え、`event: token` を受け取ってアシスタントメッセージを逐次更新する。
- 変更: `app/session/[sessionId]/components/StoryPanel.tsx` で `event: status` を表示する状態バーを追加し、送信ボタンの状態をストリーミング中に固定する。
- 変更: SSEパース処理を `lib/ai/sse.ts` に追加し、UI側で共有してバグを避ける。
- 更新テスト: `tests/e2e/app.spec.ts` を更新し、ストリーミング完了と状態表示を待って検証する。
- テスト: `npm run test` と `npm run lint` を実行する。

## アーキテクチャドキュメントを実装に合わせて更新する

- 目的: requirementsに準拠した最小構成を反映し、実装との差分をなくす。
- 変更: `docs/architecture.md` のDB設計に `entity_names`、`created_generation_id`、`task_id`、`deletions` の構成を追記する。
- 変更: `docs/architecture.md` のAPI設計に `/api/session` `/api/message` `/api/world/*` `/api/rollback` `/api/chat`(SSE) を反映する。
- 変更: `docs/architecture.md` のUIコンポーネント一覧を `SessionShell`/`StoryPanel`/`WorldPanel`/`MessageItem`/`ChatComposer` に合わせる。
