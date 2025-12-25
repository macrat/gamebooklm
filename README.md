# GamebookLM

GamebookLM is a solo TRPG web app where an LLM acts as the game master. It supports
multiple sessions, a Story chat tab, a World tab backed by a knowledge graph, and
generation-based rollback.

## Requirements

- Node.js 18+
- npm

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy the environment template and set your LLM settings:

   ```bash
   cp .env.example .env
   ```

Environment variables:

- GAMEBOOKLM_DB_PATH: optional SQLite file path (default: data/gamebooklm.sqlite)
- GROK_API_KEY: required for xAI Grok (optional GROK_MODEL, GROK_BASE_URL)
- LLM_PROVIDER=ollama to use Ollama (optional OLLAMA_MODEL, OLLAMA_API_KEY, OLLAMA_BASE_URL)
- LLM_MODEL overrides model selection for any provider

## Run

```bash
npm run dev
```

Open http://localhost:3000 in your browser.

## Basic Usage

- Create a new session and provide a session title plus a scenario or player name prompt.
- Use the Story tab to chat with the GM, edit messages, or roll back to a previous message.
- Use the World tab to review and edit entities and relations; it follows rollbacks.
