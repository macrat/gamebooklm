# RPG-LM 実装タスク（残タスク）

`docs/requirements.md` と現行実装の差分を埋めるための残タスク一覧。

## LLMストリーミング基盤を追加する

## SSEチャットAPIを実装する

## エージェント状態イベントを発火できるようにする

## ストーリー画面でSSEを購読し、状態を可視化する

## アーキテクチャドキュメントを実装に合わせて更新する

- 目的: requirementsに準拠した最小構成を反映し、実装との差分をなくす。
- 変更: `docs/architecture.md` のDB設計に `entity_names`、`created_generation_id`、`task_id`、`deletions` の構成を追記する。
- 変更: `docs/architecture.md` のAPI設計に `/api/session` `/api/message` `/api/world/*` `/api/rollback` `/api/chat`(SSE) を反映する。
- 変更: `docs/architecture.md` のUIコンポーネント一覧を `SessionShell`/`StoryPanel`/`WorldPanel`/`MessageItem`/`ChatComposer` に合わせる。
