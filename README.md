# VIP

Virtual Interview Patient: a web app where medical students talk by voice to a virtual patient.

It runs as two processes. Nuxt serves the frontend and the API, and a LiveKit Agents worker joins rooms and runs the conversation. Business logic lives in `engine/` as pure TypeScript.

## Requirements

- Node.js 24 (`nvm use` reads `.nvmrc`)
- pnpm (the version is pinned in the `packageManager` field of `package.json`)
- A LiveKit Cloud project
- [Ollama](https://ollama.com) for the local LLM (not needed with `LLM_PROVIDER=anthropic`)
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

`DATABASE_URL` points to the SQLite file. The default in `.env.example` is
`.data/vip.sqlite`.

### Database and patient seed

Patient data lives in `patients/patients.json` and is imported into SQLite with:

```bash
pnpm db:seed
```

The command creates the database directory, runs pending TypeORM migrations and upserts all
patients. Their conditions, medication and other information are stored as related patient facts.
Running the seed again is safe: seeded patients are updated and their facts are replaced without
creating duplicates.

The API exposes the persisted data through `GET /api/patients` and
`GET /api/patients/:id`. The existing interview cases still come from
`engine/config/cases.ts`; the database-backed patient seed is intentionally separate from those
more detailed simulation cases.

### Local voice stack

The agent listens, thinks and speaks with local models by default:

| Step           | Runs in            | Default model                                             |
| -------------- | ------------------ | --------------------------------------------------------- |
| Voice activity | the agent (Silero) | bundled with `@livekit/agents`                            |
| Speech to text | Speaches in Docker | `Systran/faster-whisper-base.en`                          |
| LLM            | Ollama             | `vip-patient` (`llama3.2:1b` with a 4096-token context)   |
| Text to speech | Speaches in Docker | `speaches-ai/piper-en_US-hfc_female-medium` and `…_male…` |

```bash
docker compose up -d
pnpm voice:setup
```

`pnpm voice:setup` downloads the speech models into the `hf-hub-cache` volume and, when `LLM_PROVIDER` is `ollama`, pulls `llama3.2:1b` and creates `vip-patient` from it. The derived model exists because Ollama otherwise loads the model with its largest context, which took 6 GB of memory here. Run the command again after changing a model in `.env`.

Speaches keeps models loaded (`WHISPER__TTL: -1`), and the agent warms the speech models when a worker process starts and the Ollama model when an interview starts.

Docker on macOS has no GPU access, so Speaches runs on the CPU. `compose.yaml` pins it to 4 cores with `cpuset` and 4 GB of memory. A CPU quota (`cpus`) instead of `cpuset` makes the speech runtime start one thread per host core and slows synthesis several times over. Ollama runs natively and uses Metal.

Measured on an M1 Pro, time until a reply sentence of about 50 characters is synthesized: Piper 0.4 to 0.5 s, Kokoro 1.5 to 1.7 s. Piper is the default for that reason and picks its voice by the sex of the patient. To get the Kokoro voices of the cases back, set `TTS_MODEL=speaches-ai/Kokoro-82M-v1.0-ONNX`; leave `TTS_MODEL` empty for Piper. Whisper `base.en` needs 1 to 2 s for a 7 s question, depending on what else the machine is doing; `distil-small.en` took 2.5 to 3 s and was not more accurate.

Local speech to text is not streaming: the whole question is uploaded after you stop speaking. Each case passes its drug names and conditions to Whisper as a prompt, which fixed spellings such as "Ramaprel" for ramipril in testing.

### Fast hosted preset

For the lowest latency and the most accurate transcripts, run all three steps hosted:

```bash
STT_PROVIDER=livekit
LLM_PROVIDER=anthropic
ANTHROPIC_API_KEY=...
TTS_PROVIDER=livekit
```

- `STT_PROVIDER=livekit` streams audio to LiveKit Inference with `LIVEKIT_STT_MODEL` (default `deepgram/nova-3-medical`). The vocabulary of the case is sent as key terms. Billed to your LiveKit Cloud project.
- `LLM_PROVIDER=anthropic` uses `ANTHROPIC_MODEL` (default `claude-haiku-5-5`, the fastest; `claude-opus-5-5` is slower and stronger). Extended thinking stays off because the LiveKit Anthropic plugin does not enable it.
- `TTS_PROVIDER=livekit` uses `LIVEKIT_TTS_MODEL` (default `xai/tts-1`) and turns on LiveKit's expressive mode, so the patient can audibly breathe in, sigh or cough. The markers are stripped from the transcript. The small local Ollama model does not place them reliably.

Each of the three can be switched on its own, for example Anthropic with local speech.

### Turn-taking

Replies are capped at 150 tokens. The agent uses LiveKit's hosted turn detector with a local fallback and adaptive interruption in both `dev` and `start` mode, waits 0.3 to 2 s after you stop speaking, and resumes its sentence when an interruption turns out to be a cough or background noise. LLM requests time out after 8 s and speech requests after 15 s; failures show up under Errors in the debug panel, next to the measured end-to-end response time of each turn.

## Commands

```bash
pnpm dev          # Nuxt dev server on http://localhost:3000
pnpm dev:agent    # agent worker in watch mode
pnpm dev:all      # both in parallel
pnpm db:seed      # migrate SQLite and import patients/patients.json
pnpm voice:setup  # download speech models, create the Ollama model
pnpm build        # production build into .output/
pnpm test         # Vitest
pnpm lint         # ESLint and Oxfmt check
pnpm typecheck    # nuxt typecheck, then tsc for agent, engine and shared
pnpm exec oxfmt   # format all files
```

## API

`GET /api/health` returns `{ "status": "ok", "time": "<ISO date>" }`.

`GET /api/patients` returns all patients from SQLite with their facts.
`GET /api/patients/:id` returns one patient or 404.

`POST /api/livekit/token` takes `{ "room": string, "identity": string }` and returns `{ "token", "url" }`. An invalid body returns 400, missing LiveKit keys return 503.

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
