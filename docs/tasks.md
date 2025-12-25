# RPG-LM 実装タスク（残タスク）

`docs/requirements.md` と現行実装の差分を埋めるための残タスク一覧。

## 1. OpenAI Agents SDK の導入

- エージェント実装に OpenAI Agents SDK を組み込み
  - Narrator/Searcher/Archivist の生成フローを Agents SDK に寄せる。
  - 既存の Vercel AI SDK 連携を維持しつつ最小限の差し替え方針を決定。
  - 影響範囲のテスト（ユニット/E2E）を実施。
