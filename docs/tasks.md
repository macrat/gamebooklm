# タスク一覧

これからやらなくてはならない作業の一覧。

- 各タスクは1コミットに相当する作業範囲としてください。
- それぞれのタスクはh2レベルの見出しと、具体的で詳細な作業内容を記載してください。
- 各タスクには、目的、変更すべき内容、テストすべき内容、の3つを含めてください。
- このタスク一覧に従って作業するときは、1タスクが終わるごとにタスク一覧からそのセクションを削除して、作業内容と共にコミットしてください。

## プロバイダ固有のMODEL変数を廃止しLLM_MODELへ統一する

目的: 環境変数の数を減らし、LLM設定の理解と運用を簡単にする。
変更すべき内容: `lib/ai/client.ts` の `resolveLlmConfig` から `GROK_MODEL`/`OPENAI_MODEL`/`OLLAMA_MODEL` の参照を削除し、`LLM_MODEL` とプロバイダ既定モデルのみを使うように整理する。`.env.example` と `README.md` の記載からプロバイダ固有の `*_MODEL` を削除し、`LLM_MODEL` に一本化した説明に更新する。`tests/ai.client.config.test.ts` の環境変数前提と期待値を修正し、`LLM_MODEL` が無い場合は既定モデルが使われるテスト構成にする。
テストすべき内容: `npm run test` で `resolveLlmConfig` のモデル選択テストと既存のAI関連テストが通ることを確認する。

## OPENAI_BASE_URLの空文字を未設定扱いにする

目的: `OPENAI_BASE_URL=""` の設定で `/chat/completions` への不正URLが生成される問題を防ぐ。
変更すべき内容: `lib/ai/client.ts` のOpenAI設定で `OPENAI_BASE_URL` をトリムし、空文字の場合は `undefined` として扱うようにする（Ollama/Grokの `*_BASE_URL` も同様に整理するか検討し、影響範囲を明記する）。`tests/ai.client.config.test.ts` に空文字の `OPENAI_BASE_URL` を設定したケースを追加し、未設定と同じ挙動になることを検証する。`.env.example` と `README.md` に空文字が未設定扱いになる旨を追記する。
テストすべき内容: `npm run test` で空文字URLの取り扱いテストと既存のAIクライアントテストが通ることを確認する。

## 起動時の必須環境変数チェックを追加する

目的: 必須の環境変数が欠けた状態で起動しないようにし、実行時エラーを事前に防ぐ。
変更すべき内容: `lib/ai/client.ts` もしくは新設の `lib/ai/env.ts` で、`LLM_PROVIDER` ごとに必須キー（例: `openai` → `OPENAI_API_KEY`, `xai` → `GROK_API_KEY`, `ollama` → `OLLAMA_BASE_URL` など）を検証する関数を追加する。Next.js起動時に必ず実行される場所（例: `app/layout.tsx` のサーバー側、または `app/api/*` の共通初期化）で検証を呼び、欠落時は明確なエラーを投げてプロセスが起動できないようにする。`tests/ai.error.test.ts` もしくは新規テストで、必須キー欠落時に起動/実行が失敗することを検証する。
テストすべき内容: `npm run test` で必須環境変数欠落時の検証テストが通ることを確認する。

## LLM_PROVIDERの値検証と空白トリムを追加する

目的: `LLM_PROVIDER` の誤入力や空白混入で意図しないプロバイダにフォールバックする問題を防ぐ。
変更すべき内容: `lib/ai/client.ts` の `resolveLlmConfig` で `LLM_PROVIDER` を `trim()` してから判定し、未知の値であれば明確なエラーを投げる。起動時検証に組み込み、許可する値（`xai`/`openai`/`ollama`/`mock`）をエラー文に含める。`README.md` と `.env.example` に許容値の説明を追記する。`tests/ai.client.config.test.ts` もしくは新規テストで、未知プロバイダ指定時にエラーになることを確認する。
テストすべき内容: `npm run test` でプロバイダ値検証のテストが通ることを確認する。

## GROK_BASE_URLの空文字/空白を未設定扱いにする

目的: `GROK_BASE_URL=""` や空白指定で不正URLが渡され、SDK側でエラーになる可能性を排除する。
変更すべき内容: `lib/ai/client.ts` のxAI設定で `GROK_BASE_URL` をトリムし、空文字の場合は `undefined` として扱う。必要ならOpenAIと共通の正規化関数を用意して再利用する。`.env.example` と `README.md` に空文字/空白は未設定扱いになる旨を追記する。
テストすべき内容: `npm run test` で空文字/空白URLの扱いが想定どおりであることを確認する。
