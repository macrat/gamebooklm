# GamebookLM

GamebookLM は LLM がゲームマスターを務めるソロTRPGのWebアプリです。
複数セッション、ストーリー用のチャットタブ、ナレッジグラフに基づくワールドタブ、
そして世代管理に基づく巻き戻しをサポートします。

## 必要環境

- Node.js 18+
- npm

## セットアップ

1. 依存関係をインストールします:

   ```bash
   npm install
   ```

2. 環境変数テンプレートをコピーして、LLMの設定を行います:

   ```bash
   cp .env.example .env
   ```

環境変数:

- GAMEBOOKLM_DB_PATH: SQLiteの保存先ファイルパス (省略時: data/gamebooklm.sqlite)
- XAI_API_KEY: xAI 用 (XAI_BASE_URL は任意)
- XAI_BASE_URL: xAI APIのベースURL (空文字/空白のみの場合は未設定扱い)
- ANTHROPIC_API_KEY: Anthropic 用
- GOOGLE_GENERATIVE_AI_API_KEY: Google Generative AI 用
- OPENAI_API_KEY: OpenAI 用 (OPENAI_BASE_URL は任意)
- OPENAI_BASE_URL: OpenAI APIのベースURL (空文字の場合は未設定扱い)
- LLM_PROVIDER=ollama: Ollama を使う場合に指定 (OLLAMA_API_KEY, OLLAMA_BASE_URL は任意)
- LLM_PROVIDER=openai: OpenAI を使う場合に指定 (OPENAI_BASE_URL は任意)
- LLM_PROVIDER=anthropic: Anthropic を使う場合に指定
- LLM_PROVIDER=google: Google Generative AI を使う場合に指定
- LLM_PROVIDER=mock: テスト用のモック応答を使う場合に指定
- LLM_MODEL: どのプロバイダーでもモデル指定を上書き
- LLM_PROVIDER の許容値: xai / anthropic / google / openai / ollama / mock

## 起動

```bash
npm run dev
```

ブラウザで http://localhost:3000 を開きます。

## 基本的な使い方

- 新しいセッションを作成し、セッション名とシナリオまたはプレイヤー名の要望を入力します。
- ストーリータブでGMと会話し、メッセージの編集や任意時点への巻き戻しを行います。
- ワールドタブでEntityとRelationを確認・編集でき、巻き戻しにも追従します。
