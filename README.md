# VIP

Virtual Interview Patient: a web app where medical students talk by voice to a virtual patient.

It runs as two processes. Nuxt serves the frontend and the API, and a LiveKit Agents worker joins rooms and runs the conversation. Business logic lives in `engine/` as pure TypeScript.

## Requirements

- Node.js 24 (`nvm use` reads `.nvmrc`)
- pnpm (the version is pinned in the `packageManager` field of `package.json`)
- A LiveKit Cloud project
- An Anthropic API key, or [Ollama](https://ollama.com) with `LLM_PROVIDER=ollama`
- An Apple Silicon Mac for the speech models

## Setup

```bash
pnpm install
pnpm dev
```

`pnpm dev` first sets the project up and then starts the web app on <http://localhost:3000>, the agent and the speech server. The setup step:

1. creates `.env` from `.env.example` when there is none,
2. asks in the terminal for the keys that are still empty and saves them to `.env`,
3. downloads the avatar models into `public/avatars/`,
4. with `LLM_PROVIDER=ollama`, pulls `llama3.2:1b` and creates the `vip-patient` model.

Steps that are already done are skipped, so later starts go straight to the servers. You need two accounts for the keys:

- **LiveKit Cloud.** Sign in at <https://cloud.livekit.io>, create a project and, in the project settings under API Keys, create a key. That gives `LIVEKIT_URL` (`wss://<project>.livekit.cloud`), `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET`.
- **Anthropic.** `ANTHROPIC_API_KEY` from <https://console.anthropic.com>. Not needed with Ollama.

`DATABASE_URL` points to the SQLite file. The default in `.env.example` is
`.data/vip.sqlite`.

### Database and patient seed

Patient data lives in `patients/patients.json` and is imported into SQLite with:

```bash
pnpm db:seed
```

The command creates the database directory, runs pending Drizzle migrations and upserts all
patients. Their conditions, medication and other information are stored as related patient facts.
Running the seed again is safe: seeded patients are updated and their facts are replaced without
creating duplicates.

The API exposes the persisted data through `GET /api/patients` and
`GET /api/patients/:id`. The existing interview cases still come from
`engine/config/cases.ts`; the database-backed patient seed is intentionally separate from those
more detailed simulation cases.

### Voice pipeline

| Step           | Runs in                    | Default model                                        |
| -------------- | -------------------------- | ---------------------------------------------------- |
| Voice activity | the agent (Silero)         | bundled with `@livekit/agents`                       |
| Speech to text | mlx-audio on the Mac's GPU | `mlx-community/nemotron-3.5-asr-streaming-0.6b-8bit` |
| LLM            | Anthropic API              | `claude-haiku-5-5`                                   |
| Text to speech | mlx-audio on the Mac's GPU | `mlx-community/chatterbox-turbo-4bit`                |

The [mlx-audio](https://github.com/Blaizzy/mlx-audio) speech server runs through [uv](https://docs.astral.sh/uv/), which brings its own Python; when uv is not installed, it is downloaded into `.uv/` in this folder. On the first start uv installs the Python packages and the agent has the server download both speech models (about 760 MB and 420 MB), so the first conversation can take several minutes to become possible. Later starts reuse the caches.

The speech server is not in Docker because the models run on MLX, which needs the GPU of an Apple Silicon Mac, and Docker on macOS has no GPU access. On another system, run `pnpm voice:mlx` on such a Mac and set `MLX_URL` to it. This speech path has not been run or timed on the M1 Pro yet.

**LLM.** `ANTHROPIC_MODEL` picks the model (`claude-haiku-5-5` is the fastest; `claude-opus-5-5` is slower and stronger). Extended thinking stays off because the LiveKit Anthropic plugin does not enable it. For a fully local setup, set `LLM_PROVIDER=ollama`; the setup step then pulls `llama3.2:1b` and creates `vip-patient` from it with a 4096-token context, because Ollama otherwise loads the model with its largest context, which took 6 GB of memory here. No Anthropic key is needed in that case. The small model places the sound tags unreliably and does not move the avatar.

**Speech to text.** Audio is sent over a websocket while you speak and partial transcripts come back during the sentence. The server runs its own voice activity detection and only transcribes while someone is speaking. In this mode the server ignores the vocabulary of the case and detects the language itself, so drug names may be misspelled. A model whose name contains neither `streaming` nor `realtime`, for example `MLX_STT_MODEL=mlx-community/whisper-large-v3-turbo-q4` (about 460 MB), is used differently: the whole question is uploaded after you stop speaking, together with the drug names and conditions of the case as a prompt.

**Text to speech.** The patient is told to write `[cough]`, `[sigh]`, `[sniff]`, `[groan]`, `[gasp]`, `[clear throat]`, `[chuckle]` or `[laugh]`, and the model voices them. There is no sneeze. The tags are removed from the transcript. Audio plays while the rest of the sentence is still being generated, in pieces of about half a second, and the request is closed when you interrupt, which stops generation on the server. If playback stutters because the Mac generates slower than real time, set `MLX_TTS_STREAM=off`; each sentence is then synthesized as a whole before it plays. Every patient has the same built-in voice, whatever their sex, and the model is English only.

Speech to text and text to speech share one GPU and one server process.

### Turn-taking

The agent uses LiveKit's hosted turn detector with a local fallback and adaptive interruption in both `dev` and `start` mode, waits 0.3 to 2 s after you stop speaking, and resumes its sentence when an interruption turns out to be a cough or background noise. LLM requests time out after 8 s; a speech request times out when no audio arrives for 15 s. Failures show up under Errors in the debug panel, next to the measured end-to-end response time of each turn.

## Commands

```bash
pnpm dev          # setup, then web app, agent worker and speech server
pnpm dev:setup    # only the setup step
pnpm dev:web      # only the Nuxt dev server on http://localhost:3000
pnpm dev:agent    # only the agent worker, in watch mode
pnpm voice:mlx    # only the mlx-audio speech server
pnpm db:generate  # generate a migration after changing the Drizzle schema
pnpm db:migrate   # apply pending Drizzle migrations
pnpm db:seed      # migrate SQLite and import patients/patients.json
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
scripts/  setup, avatar download and the mlx-audio server launcher
```

The `~engine` and `~shared` aliases are defined in `nuxt.config.ts`, `agent/tsconfig.json` and `vitest.config.ts`. Change all three together.
