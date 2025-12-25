# RPG-LM 実装タスク（残タスク）

`docs/requirements.md` と現行実装の差分を埋めるための残タスク一覧。

## エージェント共通のシーン/目標コンテキストを導入する

- 目的: requirementsの「ゲーム内時間はすべてのエージェントのSystemプロンプトに反映」を満たす。
- 変更: `lib/agents/context.ts` を新規追加し、`getScene`/`listTasks` を使ってシーンと目標の文字列を組み立てる関数を定義する。
- 変更: `lib/agents/narrator.ts` のSystemプロンプト生成を共通関数に置き換える。
- 変更: `lib/agents/searcher.ts` と `lib/agents/archivist.ts` で共通関数を使い、Systemプロンプトに同じシーン/目標情報を付与する。
- 追加テスト: `tests/agents.prompt.test.ts` を追加し、シーンと目標が生成文字列に含まれることを検証する。
- テスト: `npm run test` と `npm run lint` を実行する。

## LLMストリーミング基盤を追加する

- 目的: SSEでトークンを逐次配信できるサーバー側の基盤を作る。
- 変更: `lib/ai/client.ts` に `streamGenerateWithModel` を追加し、`streamText` を使ってテキストdeltaを返す非同期ジェネレータを実装する。
- 変更: LLMモック時は固定のチャンク列を返すようにし、ストリーミングUIのテストが決定論的になるようにする。
- 追加テスト: `tests/ai.stream.test.ts` を追加し、モックストリームのチャンク順序と終端処理を検証する。
- テスト: `npm run test` と `npm run lint` を実行する。

## SSEチャットAPIを実装する

- 目的: `/api/chat` をSSE化し、Narratorの出力をストリーミング配信できるようにする。
- 変更: `app/api/chat/route.ts` を `text/event-stream` で返す実装に置き換え、`event: token` と `event: status` と `event: done` を送信する。
- 変更: ストリーム完了後にトークンを結合し、`addMessage` でユーザー/アシスタントのメッセージを保存する。
- 変更: 保存完了後に `runArchivist` を呼び出し、失敗時は `event: error` を送ってクライアントに伝える。
- 追加テスト: `lib/ai/sse.ts` を追加してSSE行の整形処理を切り出し、`tests/ai.sse.test.ts` でイベントフォーマットを検証する。
- テスト: `npm run test` と `npm run lint` を実行する。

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
