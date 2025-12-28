# タスク一覧

これからやらなくてはならない作業の一覧。

- 各タスクは1コミットに相当する作業範囲としてください。
- それぞれのタスクはh2レベルの見出しと、具体的で詳細な作業内容を記載してください。
- 各タスクには、目的、変更すべき内容、テストすべき内容、の3つを含めてください。
- このタスク一覧に従って作業するときは、1タスクが終わるごとにタスク一覧からそのセクションを削除して、作業内容と共にコミットしてください。

## Narratorのストリーミング/非ストリーミングコメントを現状に合わせて更新する

目的: コメントが実際の呼び出し経路と一致しない状態を解消し、保守時の誤解を防ぐ。
変更すべき内容: `lib/agents/narrator.ts` の「ストリーミング/非ストリーミングの両方で同じSystemプロンプトを使い、挙動差を避ける。」というコメントは、現在の実運用ではストリーミングAPI(`/api/chat`)が通常ターンの唯一の経路で、非ストリーミングはテスト用途のみであるため実態とずれている。現行の呼び出し構成に即した説明へ修正するか、誤解を招く場合は削除する。
テストすべき内容: コメント更新のみのためテストは不要だが、必要に応じて `npm run test` を実行する。

## Archivistエラー時にストーリー結果が失われる可能性を検証するテストを追加する

目的: Archivistが失敗してもストーリー自体は確定させる仕様に対し、UI側が誤ってメッセージを破棄する可能性があるため、回帰を防ぐ。
変更すべき内容: `app/session/[sessionId]/components/StoryPanel.tsx` ではSSEの `error` イベント受信時に即座に `clearPendingMessages` を実行しており、`/api/chat` が「error→done」順で送信するArchivist失敗時に、`done` が届いてもペンディングが消えてしまう可能性がある。`tests/story-panel.error.test.tsx` に、`error` の後に `done` が続くSSEを再現し、メッセージが確定して残るべきことを確認するテストを追加する。
テストすべき内容: 追加したUIテストで「error後にdoneが来てもメッセージが残る」ことを検証する。テストの結果バグが見つかった場合は、同じコミットの中で修正して良い。

## LLM応答が空だった場合のArchivist記録内容を検証するテストを追加する

目的: LLMが空文字を返した場合に、表示用のフォールバック文言とArchivistへ渡す内容が一致せず記録漏れになる可能性があるため、意図通りかを確認して再発を防ぐ。
変更すべき内容: `app/api/chat/route.ts` と `app/api/session/route.ts` では、ユーザー向けには「LLMの応答がありませんでした。」でフォールバックしているが、Archivistには空文字が渡る可能性がある（`finalText`/`narratorText` をそのまま渡しているため）。`tests/api.chat.route.test.ts` あるいは `tests/session.intro.test.ts` に、LLMの応答が空だった場合でもArchivistに表示と同じ内容が渡るべきかを検証するテストを追加し、挙動を明確化する。
テストすべき内容: 追加したテストで「空応答時のArchivist入力が期待値と一致する」ことを確認する。テストの結果バグが見つかった場合は、同じコミットの中で修正して良い。

## 通常ターンで空応答時はArchivistを起動しないようにする

目的: 通常ターンでLLMが空応答の場合は記録すべき情報が無いため、不要なArchivist処理を避けてログの汚染と無駄な処理を防ぐ。
変更すべき内容: `/api/chat` で `finalText` が空の場合は、ユーザー向けにはフォールバック文言を返すが、Archivistの呼び出し自体をスキップするように変更する。`tests/api.chat.route.test.ts` に、空応答時にArchivistが呼ばれないことを検証するテストを追加する。
テストすべき内容: 追加したテストで「空応答時にArchivistが呼ばれない」ことを確認する。テストの結果バグが見つかった場合は、同じコミットの中で修正して良い。

## イントロ生成でLLMやArchivistが失敗した場合はゲーム開始を阻止する

目的: ゲーム開始前のイントロ生成に失敗した場合は破損したセッションを作らず、ユーザーにエラーを提示して開始を止める。
変更すべき内容: `/api/session` のイントロ生成で `runNarratorIntro` が失敗または空応答した場合、もしくは `runArchivist` が失敗した場合はセッションを作成せず、エラーを返すように変更する。UI側はゲーム画面への遷移を行わずエラー表示を行う。`tests/session.intro.test.ts` などに、失敗時はセッションが作成されないこと、エラーが返ることを検証するテストを追加する。
テストすべき内容: 追加したテストで「イントロ生成失敗時にセッションが作成されずエラーが返る」ことと「UIが遷移しない」ことを確認する。テストの結果バグが見つかった場合は、同じコミットの中で修正して良い。

## StoryPanelの到達不能コードを削除する

目的: デッドコードを削除してコードの可読性と保守性を向上させる。
変更すべき内容: `app/session/[sessionId]/components/StoryPanel.tsx` の `sendMessage` 関数内で、whileループ後の `setIsSending(false)` (234行目付近) が到達不能コードになっている。このコードは232行目の `return` の後にあるため絶対に実行されない。また、全ての終了パス（hasDone=true、hasError=true、ストリーミング中断）で既に `setIsSending(false)` が呼ばれているため、この行を削除する。
テストすべき内容: 既存の `tests/story-panel.success.test.tsx` と `tests/story-panel.error.test.tsx` が引き続きパスすることを確認する。

## Relation更新ツールの同一バッチ内重複チェックを修正する

目的: `update_relations` ツールで同一バッチ内の重複更新を検出できるようにし、不要なデータの蓄積を防ぐ。
変更すべき内容: `lib/ai/tools.ts` の `update_relations` ツール実装で、`existing` 配列がバッチ処理中に更新されないため、同一バッチ内で複数の更新が同じ値になろうとした場合に検出されない。`add_relations` と同様に、処理済みの更新を追跡して後続の重複チェックに含めるよう修正する。具体的には `map` を `for` ループに変更し、処理したRelationの情報を `existing` に追加するか、別の配列で追跡する。
テストすべき内容: `tests/ai.tools.extra.test.ts` に、同一バッチ内で同じ値への重複更新が1つにまとめられることを検証するテストを追加する。

## MessageRecord.role から未使用の "system" を削除する

目的: 未使用の型定義を削除してコードの明確性を向上させ、意図しない使用を防ぐ。
変更すべき内容: `lib/types/models.ts` の `MessageRecord` 型で `role: "user" | "assistant" | "system"` と定義されているが、`"system"` は実装で一度も使用されていない。`addMessage` の全呼び出しが `"user"` または `"assistant"` のみであり、messagesテーブルに `role='system'` のレコードが挿入されることはない。型定義から `"system"` を削除して `role: "user" | "assistant"` に変更する。
テストすべき内容: TypeScriptのコンパイルが通ることを確認し、既存テストがパスすることを確認する。万が一 `"system"` を使用している箇所があればコンパイルエラーで検出される。

## SSEパーサーを仕様準拠に修正する

目的: SSE仕様に準拠した実装に修正し、先頭空白を含むデータが正しく処理されるようにする。
変更すべき内容: `lib/ai/sse.ts` の `createSseParser` 関数内で `line.slice(5).trimStart()` としているが、SSE仕様ではコロン後の「1つの空白のみ」を削除すべきである。現在の実装では全ての先頭空白が削除されるため、LLMがマークダウンのインデントや意図的な空白で始まるテキストを生成した場合にデータが破損する。`trimStart()` を `content.startsWith(" ") ? content.slice(1) : content` に置き換える。
テストすべき内容: `tests/ai.sse.test.ts` に、先頭に複数の空白を含むデータが正しくパースされることを検証するテストを追加する。例: `data:   hello` が `"  hello"` (先頭2つの空白が保持) としてパースされることを確認。

## セッションAPI (GET/PATCH/DELETE) のエラーハンドリングテストを追加する

目的: セッション管理APIのエラーハンドリングが正しく動作することを保証し、回帰を防ぐ。
変更すべき内容: `app/api/session/route.ts` の GET/PATCH/DELETE メソッドに対するエラーハンドリングテストが不足している。同じディレクトリの `/api/session/intro` は充実したエラーテストがあるのに対し、main の PATCH/DELETE には400/404/500のテストがない。`tests/api.session.route.test.ts` を新規作成し、以下のテストを追加する:
- GET: セッション一覧取得の正常系
- PATCH: sessionIdがない場合の400、titleがない/空白の場合の400、正常系
- DELETE: sessionIdがない場合の400、正常系
テストすべき内容: 追加した全てのテストがパスすることを確認する。

## NewSessionModal と SessionCard のテストを追加する

目的: セッション管理UIの重要な機能がテストでカバーされ、回帰を防ぐ。
変更すべき内容: `components/NewSessionModal.tsx` と `components/SessionCard.tsx` は `tests/ui-working-state.test.tsx` で部分的にテストされているが、重要なエッジケースがカバーされていない。以下のテストを追加する:
- NewSessionModal: 空のタイトルで送信ボタンを押しても送信されないこと、モーダルを閉じた時に状態がリセットされること
- SessionCard: 空のタイトルでリネーム保存されないこと、削除確認でキャンセルした場合に削除されないこと、リネーム成功時に編集モードが解除されること
`tests/new-session-modal.test.tsx` と `tests/session-card.test.tsx` を新規作成するか、既存の `tests/ui-working-state.test.tsx` を拡張する。
テストすべき内容: 追加した全てのテストがパスすることを確認する。
