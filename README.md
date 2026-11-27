# VIP

Virtual Interview Patient: a web app where medical students talk by voice to a virtual patient.

It runs as two processes. Nuxt serves the frontend and the API, and a LiveKit Agents worker joins rooms and runs the conversation. Business logic lives in `engine/` as pure TypeScript.

## Requirements

- Node.js 24 (`nvm use` reads `.nvmrc`)
- pnpm (the version is pinned in the `packageManager` field of `package.json`)
- A LiveKit Cloud project

## Setup

```bash
nvm use
pnpm install
cp .env.example .env
```

### LiveKit Cloud keys

1. Sign in at <https://cloud.livekit.io> and create a project.
2. In the project settings, open API Keys and create a key.
3. Put the values into `.env`:
   - `LIVEKIT_URL`: the project WebSocket URL, for example `wss://<project>.livekit.cloud`
   - `LIVEKIT_API_KEY`
   - `LIVEKIT_API_SECRET`

`ANTHROPIC_API_KEY` and `DATABASE_URL` are not used yet.

## Commands

```bash
pnpm dev          # Nuxt dev server on http://localhost:3000
pnpm dev:agent    # agent worker in watch mode
pnpm dev:all      # both in parallel
pnpm build        # production build into .output/
pnpm test         # Vitest
pnpm lint         # ESLint and Oxfmt check
pnpm typecheck    # nuxt typecheck, then tsc for agent, engine and shared
pnpm exec oxfmt   # format all files
```

## API

`GET /api/health` returns `{ "status": "ok", "time": "<ISO date>" }`.

`POST /api/livekit/token` takes `{ "room": string, "identity": string }` and returns `{ "token", "url" }`. An invalid body returns 400, missing LiveKit keys return 500.

```bash
curl -X POST http://localhost:3000/api/livekit/token \
  -H 'content-type: application/json' \
  -d '{"room":"test-room","identity":"student-1"}'
```

The token route has no authentication yet. Anyone who can reach it can get a token for any room and identity, so add auth before deploying.

## Structure

```
app/      Nuxt frontend (Nuxt UI, Pinia)
server/   Nitro API routes
shared/   types, constants and schemas used everywhere
engine/   pure business logic: schemas/, domain/, config/
agent/    LiveKit Agents worker with its own tsconfig
```

The `~engine` and `~shared` aliases are defined in `nuxt.config.ts`, `agent/tsconfig.json` and `vitest.config.ts`. Change all three together.
