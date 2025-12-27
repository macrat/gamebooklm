# GamebookLM アーキテクチャ設計

## 目的

`docs/requirements.md` に基づき、Next.js(App Router) を前提とした実装レベルの設計を示す。UI構造、データ設計、API/エージェント連携、ファイル配置まで具体化する。

## 全体像

- 単一ユーザー向けのWebアプリ。ログインは不要。
- セッション単位でストーリーとワールド(ナレッジグラフ)を管理する。
- チャットログとナレッジグラフは世代管理し、任意地点に巻き戻せる。
- セッション名やイントロメッセージは世代管理しない。イントロは最初の導入文のため、そこまで戻したい場合は新規セッションでやり直す方針とする。
- LLMは Narrator/Searcher/Archivist の3エージェントで協調。
- 永続化は SQLite、APIは Next.js Route Handler を利用。

## 技術スタック

- Next.js(App Router)
- TypeScript
- Vercel AI SDK (チャットストリーミング)
- SQLite (node sqlite library)
- LLMプロバイダ: xAI / OpenAI / Anthropic / Google / Ollama

## LLMプロバイダ切り替え

- 環境変数 `LLM_PROVIDER` で利用するLLMプロバイダを切り替える。
- モデル名は `LLM_MODEL` で上書きできる。
- プロバイダごとに以下のAPIキーを利用する。
  - xAI: `XAI_API_KEY` (`XAI_BASE_URL` を任意指定)
  - OpenAI: `OPENAI_API_KEY` (`OPENAI_BASE_URL` を任意指定)
  - Anthropic: `ANTHROPIC_API_KEY`
  - Google: `GOOGLE_GENERATIVE_AI_API_KEY`
  - Ollama: `OLLAMA_BASE_URL`, `OLLAMA_API_KEY` (APIキー未設定時は互換値を利用)
- テストでは `LLM_PROVIDER=mock` を使い、外部API呼び出しを行わない。

## ルーティングと画面設計

### 画面構成

1. 開始画面
   - 既存セッション一覧 + 新規セッション作成。
   - 新規作成時はモーダルで世界観要望/プレイヤー名を入力。

2. ゲーム画面
   - 2タブ構成: 「ストーリー」「ワールド」
   - ストーリー: チャットUI + メッセージ編集 + 巻き戻し操作。
   - ワールド: Entity/Relationの閲覧・編集。巻き戻しで連動。

### App Router のページ構成

- `/` (開始画面)
- `/session/[sessionId]` (ゲーム画面)

### Next.js コンポーネント設計

- Server Components を基本とし、対話的UIのみ Client Components。
- 長時間処理/ストリーミングは Route Handler で処理。
- DBアクセスは Route Handler で実施する。
  - UI が `/api/*` を直接呼ぶため、Route Handler 側にDB操作が集中する。

## データ設計 (SQLite)

### コア概念

- `Session`: プレイ単位。名称、作成日、現在の世代等を保持（名称/イントロは世代管理しない）。
- `SessionIntro`: イントロ情報。世代管理対象外で、ユーザー要望とナレーションを保存する。
- `Generation`: 世代管理対象の履歴。巻き戻しは `Session.current_generation_id` を切替。
- `Message`: チャット履歴。編集/巻き戻し対応のため世代に紐付ける。
- `Scene`: ゲーム内時間・場所などの状態。
- `Task`: プレイヤー目標。
- `Entity`/`Relation`: ナレッジグラフ。世代管理の対象。

注記: 現行実装では `Scene` と `Task` も世代管理され、巻き戻しで過去状態に戻る。

### 世代管理の基本方針

- 世代管理対象(Message/Entity/Relation)の変更は新しい `generation_id` を生成して記録。
- 参照時は `Session.current_generation_id` を基準に「その時点で有効な行」を取得。
- 巻き戻しは `Session.current_generation_id` の更新のみで完結。
- Entity/Relation は「有効範囲」を持つイベントソーシング方式。

### テーブル設計 (概略)

- `sessions`
  - `id` (PK), `title`, `created_at`, `current_generation_id`, `intro_message_id` (legacy)

- `session_intros`
  - `session_id` (PK), `user_prompt`, `assistant_message`, `user_message_id`, `assistant_message_id`, `created_at`, `updated_at`

- `generations`
  - `id` (PK), `session_id` (FK), `parent_id` (FK, nullable), `created_at`, `note`

- `messages`
  - `id` (PK), `session_id` (FK), `generation_id` (FK)
  - `role` (user|assistant|system), `content`, `created_at`, `edited_from_id` (nullable)

- `scene_state`
  - `id` (PK), `session_id` (FK), `generation_id` (FK)
  - `in_game_date`, `time_of_day`, `location`, `notes`

- `tasks`
  - `id` (PK), `task_id`, `session_id` (FK), `generation_id` (FK)
  - `status` (active|done|archived), `content`

- `entities`
  - `uuid` (PK), `session_id` (FK), `created_generation_id` (FK)

- `entity_names`
  - `id` (PK), `entity_uuid` (FK), `generation_id` (FK), `name`

- `entity_observations`
  - `id` (PK), `entity_uuid` (FK), `generation_id` (FK), `content`

- `relations`
  - `id` (PK), `session_id` (FK)
  - `from_entity_uuid` (FK), `to_entity_uuid` (FK)
  - `relation`, `generation_id` (FK)

- `deletions`
  - `id` (PK), `session_id` (FK), `generation_id` (FK)
  - `target_type` (entity|relation|message|task|observation), `target_id`

### 有効データの取得

- `current_generation_id` までの履歴を対象に取得し、`deletions` に含まれるものは除外。
- `edited_from_id` がある場合は最新世代のメッセージを採用。

## エージェント設計

### Narrator

- 役割: ユーザーと対話しストーリーを生成。
- ツール: `search`, `dice_roll`, `update_scene`, `update_tasks`
- システムプロンプトには「未知の固有名詞は search を使う」指示を必ず入れる。

### Searcher

- 役割: チャット履歴/ナレッジグラフを検索し自然言語で回答。
- ツール: `search_chat_history`, `search_knowledge_graph`, `read_entity`
- 情報が無い場合は「情報が記録されていない」と返す指示を入れる。

### Archivist

- 役割: チャット内容から Entity/Relation を更新。
- ツール: `search_chat_history`, `search_knowledge_graph`, `read_entity`,
  `create_entity`, `rename_entity`, `add_observations`, `remove_observations`
- 重複や矛盾回避のため既存情報検索を優先。

## API 設計

### Route Handlers

- UI が直接 `fetch` する標準インターフェイスとして扱い、DB操作もここで完結させる。
- `POST /api/chat`
  - Vercel AI SDK を用いて Narrator のストリーム生成 (SSE)。
  - 結果を `messages` に保存し、完了後 Archivist を実行。

- `GET /api/session`
  - セッション一覧を取得する。
- `POST /api/session`
  - セッションを作成する。
- `PATCH /api/session`
  - セッション名を更新する。
- `PATCH /api/session/intro`
  - イントロナレーションを更新する。
- `DELETE /api/session`
  - セッションを削除する。

- `PATCH /api/message`
  - メッセージ内容を編集する。
- `DELETE /api/message`
  - メッセージを削除する。

- `POST /api/world/entity`
  - Entity を作成する。
- `PATCH /api/world/entity`
  - Entity の名前や観察情報を更新する。
- `DELETE /api/world/entity`
  - Entity を削除する。

- `POST /api/world/observation`
  - 観察情報を追加する。
- `PATCH /api/world/observation`
  - 観察情報を更新する。
- `DELETE /api/world/observation`
  - 観察情報を削除する。

- `POST /api/world/relation`
  - Relation を作成する。
- `PATCH /api/world/relation`
  - Relation を更新する。
- `DELETE /api/world/relation`
  - Relation を削除する。

- `POST /api/rollback`
  - 指定した `generation_id` へ巻き戻し。

## UIコンポーネント設計

### 開始画面

- `SessionList`: 既存セッション一覧。
- `NewSessionModal`: 新規セッション入力。
- `SessionCard`: 開始/編集/削除。

### ゲーム画面

- `SessionShell`
- `StoryPanel`
- `WorldPanel`
- `MessageItem`
- `ChatComposer`

## ファイル/ディレクトリ構成

```
app/
  layout.tsx
  page.tsx                  # 開始画面
  session/
    [sessionId]/
      page.tsx             # ゲーム画面
      components/
        ChatComposer.tsx
        MessageItem.tsx
        SessionShell.tsx
        StoryPanel.tsx
        WorldPanel.tsx
  api/
    chat/route.ts
    message/route.ts
    rollback/route.ts
    session/route.ts
    session/
      intro/route.ts
    world/
      entity/route.ts
      observation/route.ts
      relation/route.ts
components/
  NewSessionModal.tsx
  SessionCard.tsx
  SessionList.tsx
lib/
  db/
    index.ts               # SQLite 接続
    schema.ts              # テーブル定義
    queries.ts             # SQLクエリ
  agents/
    narrator.ts
    searcher.ts
    archivist.ts
  ai/
    tools.ts               # search/dice/update_scene/update_tasks
  types/
    models.ts
public/
  ...
docs/
  requirements.md
  architecture.md
```

## データアクセス方針

- `lib/db/index.ts` で SQLite 接続を共通化。
- 直接SQLを実装し、型は `lib/types/models.ts` で集中定義。
- 初期表示など読み取りは Server Components から直接 `lib/db/queries.ts` を呼ぶ。
- 更新系/ストリーミングは Route Handler に集約し、UIからは `/api/*` を経由する。

## 巻き戻し設計

- `MessageItem` の操作で対象メッセージの `generation_id` を取得。
- `POST /api/rollback` で `sessions.current_generation_id` を更新。
- 以降の閲覧/編集/ストリーム生成は新しい世代基準で処理。
- イントロメッセージは `session_intros` に保持し、巻き戻し対象外とする。

## テスト/運用

### テスト方針

- Vitest でユニット/統合テストを実施し、`lib/` のロジックとDB操作を網羅。
- Playwright でE2Eテストを実施し、開始画面〜セッション進行〜巻き戻しまでの主要導線を検証。
- テスト中の LLM 連携は必ずモックに置き換え、決定論的な応答で検証する。
- API Route/Server Actions は LLM モックを注入可能にし、テスト時は実SDKを呼ばない。

### 運用

- SQLite ファイルは `data/gamebooklm.sqlite` を想定。
- 自宅サーバーデプロイを想定し、Next.js は Node runtime を使用。
