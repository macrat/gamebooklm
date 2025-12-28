# タスク一覧

これからやらなくてはならない作業の一覧。

- 各タスクは1コミットに相当する作業範囲としてください。
- それぞれのタスクはh2レベルの見出しと、具体的で詳細な作業内容を記載してください。
- 各タスクには、目的、変更すべき内容、テストすべき内容、の3つを含めてください。
- このタスク一覧に従って作業するときは、1タスクが終わるごとにタスク一覧からそのセクションを削除して、作業内容と共にコミットしてください。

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
