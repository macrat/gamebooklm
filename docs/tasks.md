# タスク一覧

これからやらなくてはならない作業の一覧。

- 各タスクは1コミットに相当する作業範囲としてください。
- それぞれのタスクはh2レベルの見出しと、具体的で詳細な作業内容を記載してください。
- 各タスクには、目的、変更すべき内容、テストすべき内容、の3つを含めてください。
- このタスク一覧に従って作業するときは、1タスクが終わるごとにタスク一覧からそのセクションを削除して、作業内容と共にコミットしてください。

## ワールド検索で削除済みEntityを除外する

目的: 削除済みのEntity/Observation/Relationが検索結果に残って誤情報を返すのを防ぐ。
変更すべき内容: `lib/db/queries.ts` の `searchKnowledgeGraph` に、削除済みEntityを除外する条件を `observationMatches` と `relationMatches` に追加する。削除済みEntityに紐づく観察・Relationが検索対象から外れることを保証するテストを `tests/db.search.test.ts` に追加する。
テストすべき内容: `npm run test` で検索の削除反映ケース（Entity削除後に観察/Relationが検索結果に出ないこと）を検証する。

## ワールドEntity APIで存在しないセッションを404で返す

目的: セッションID誤指定時に500が返るのを防ぎ、APIのエラーハンドリングを一貫させる。
変更すべき内容: `app/api/world/entity/route.ts` のPOST/PATCH/DELETEで `getSession` を使った存在チェックを追加し、存在しない場合は404を返す。該当ルートのテストを新規追加して、無効なセッションIDで404になることを確認する。
テストすべき内容: `npm run test` でワールドEntity APIのセッション不正ケースが404になることを検証する。

## ワールドObservation APIで存在しないセッションを404で返す

目的: Observation操作のセッション不一致が500になる問題を解消し、UI側が正しくエラー処理できるようにする。
変更すべき内容: `app/api/world/observation/route.ts` のPOST/PATCH/DELETEでセッション存在チェックを追加し、存在しない場合は404を返す。セッション不存在時のAPI応答を確認するテストを追加する。
テストすべき内容: `npm run test` でObservation APIのセッション不正ケースが404になることを検証する。

## ワールドRelation APIで存在しないセッションを404で返す

目的: Relation操作で無効なセッションIDを渡した場合の500を防ぎ、APIの失敗条件を明確化する。
変更すべき内容: `app/api/world/relation/route.ts` のPOST/PATCH/DELETEでセッション存在チェックを追加し、存在しない場合は404を返す。セッション不正時のAPIテストを追加する。
テストすべき内容: `npm run test` でRelation APIのセッション不正ケースが404になることを検証する。

## ワールドEntity更新/削除で存在しないEntityを404で返す

目的: 存在しないEntity操作時に500が返るのを防ぎ、ユーザーに正確なエラーを返す。
変更すべき内容: `app/api/world/entity/route.ts` のPATCH/DELETEで `readEntity` などを使った存在確認を行い、存在しない場合は404を返す。Entity不存在時に世代が増えないことも含めてテストを書く。
テストすべき内容: `npm run test` でEntity不存在時のAPI応答と世代更新の有無を確認する。

## Observation更新/削除で存在しない観察IDを404で返す

目的: `updateObservations` が例外を投げた際に500になる問題を解消し、誤操作時の挙動を安定させる。
変更すべき内容: 観察IDの事前検証を追加し、存在しない場合は `app/api/world/observation/route.ts` から404を返す。例外時に世代が進まないようにチェック順序も調整する。テストで観察ID不正時のレスポンスと世代更新の有無を確認する。
テストすべき内容: `npm run test` でObservation更新/削除の不正IDケースが404になることを検証する。

## Relation作成/更新/削除の存在チェックを追加する

目的: 存在しないEntityやRelationで更新が走った場合に500が返る問題を解消し、ワールド整合性を守る。
変更すべき内容: `app/api/world/relation/route.ts` のPOSTでfrom/to Entityの存在確認、PATCH/DELETEでRelationの存在確認を追加し、存在しない場合は404を返す。必要であればRelation取得用のクエリ関数を追加する。テストで不正IDのケースを追加する。
テストすべき内容: `npm run test` でRelation APIの不正Entity/Relationケースが404になることを検証する。

## StoryPanelの送信失敗時に仮メッセージを整理する

目的: `/api/chat` が失敗した場合にUIに空の仮メッセージが残る問題を防ぎ、再送信しやすくする。
変更すべき内容: `app/session/[sessionId]/components/StoryPanel.tsx` で非OKレスポンスやSSEエラー時にpendingメッセージを取り除く処理を追加し、ステータス表示も適切に更新する。失敗時の挙動を検証するUIテストを追加する。
テストすべき内容: `npm run test` で送信失敗ケース（HTTPエラーやSSEエラー）時に仮メッセージが残らないことを確認する。
