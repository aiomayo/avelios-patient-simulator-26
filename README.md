# VIP

Virtual Interview Patient: a web app where medical students talk by voice to a virtual patient.

It runs as two processes. Nuxt serves the frontend and the API, and a LiveKit Agents worker joins rooms and runs the conversation. Business logic lives in `engine/` as pure TypeScript.

## Requirements

- Node.js 24 (`nvm use` reads `.nvmrc`)
- pnpm (the version is pinned in the `packageManager` field of `package.json`)
- A LiveKit Cloud project
- [Ollama](https://ollama.com) for the local LLM
- Docker for [Speaches](https://speaches.ai), which serves speech to text and text to speech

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

`DATABASE_URL` is not used yet.

### Local voice stack

The agent listens, thinks and speaks with local models by default:

| Step           | Runs in            | Default model                      |
| -------------- | ------------------ | ---------------------------------- |
| Voice activity | the agent (Silero) | bundled with `@livekit/agents`     |
| Speech to text | Speaches in Docker | `Systran/faster-whisper-base.en`   |
| LLM            | Ollama             | `llama3.2:1b`                      |
| Text to speech | Speaches in Docker | `speaches-ai/Kokoro-82M-v1.0-ONNX` |

```bash
ollama pull llama3.2:1b
docker compose up -d
curl -X POST http://localhost:8000/v1/models/Systran/faster-whisper-base.en
curl -X POST http://localhost:8000/v1/models/speaches-ai/Kokoro-82M-v1.0-ONNX
```

The two `curl` calls download the speech models once (about 0.5 GB) into the `hf-hub-cache` volume. Speaches unloads idle models after a few minutes and loads them again on the next request, so the first reply after a pause is slower.

The models are chosen for low latency on an Apple Silicon laptop. Docker on macOS has no GPU access, so Speaches runs on the CPU and `compose.yaml` caps it at 4 CPUs and 3 GB of memory. Ollama runs natively and uses Metal. Larger Whisper models are more accurate but noticeably slower on the CPU. Kokoro only speaks English, which is why the agent is English only.

### Anthropic instead of Ollama

Set `LLM_PROVIDER=anthropic` and `ANTHROPIC_API_KEY` in `.env`. `ANTHROPIC_MODEL` defaults to `claude-opus-5-5`; `claude-haiku-5-5` answers faster and costs less. Speech to text and text to speech stay local.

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
compose.yaml  Speaches service for speech to text and text to speech
```

The `~engine` and `~shared` aliases are defined in `nuxt.config.ts`, `agent/tsconfig.json` and `vitest.config.ts`. Change all three together.
