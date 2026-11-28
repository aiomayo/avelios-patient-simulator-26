# VIP

Virtual Interview Patient: a web app where medical students talk by voice to a virtual patient.

It runs as two processes. Nuxt serves the frontend and the API, and a LiveKit Agents worker joins rooms and runs the conversation. Business logic lives in `engine/` as pure TypeScript.

## Requirements

- Node.js 24 (`nvm use` reads `.nvmrc`)
- pnpm (the version is pinned in the `packageManager` field of `package.json`)
- A LiveKit Cloud project
- An Anthropic API key, or [Ollama](https://ollama.com) with `LLM_PROVIDER=ollama`
- For the speech models: an Apple Silicon Mac, or Docker on any other machine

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
pnpm avatars   # download the models into public/avatars/ if needed
pnpm db:seed
```

`pnpm db:seed` copies the GLB files from `public/avatars/` into `.data/static/avatars/`, runs
pending Drizzle migrations and imports the patients and their model assignments from the JSON file.
Each patient's `avatar_model` field names a source file. Running the seed again updates those assignments
and replaces the seeded files and facts without creating duplicate records.

Set `STATIC_FILES_DIR` to use a different persistent directory. Use the same setting for the seed
command and the web server. Models can be fetched from `GET /static/avatars/:file` at runtime.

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

The speech server is picked by machine, and `pnpm dev` starts it:

- **Apple Silicon Mac:** [mlx-audio](https://github.com/Blaizzy/mlx-audio), with the models in the table. It runs through [uv](https://docs.astral.sh/uv/), which brings its own Python; when uv is not installed, it is downloaded into `.uv/` in this folder. On the first start uv installs the Python packages and the server downloads both models (about 760 MB and 420 MB).
- **Linux, Windows and Intel Macs:** [Speaches](https://speaches.ai) in Docker (`compose.yaml`), on the CPU, with `Systran/faster-whisper-base.en` for speech to text and `speaches-ai/Kokoro-82M-v1.0-ONNX` for text to speech. Docker has to be installed and running. The first start pulls the image and the agent has the server download both models.

On either one the first conversation can take several minutes to become possible; later starts reuse the caches. `SPEECH_SERVER=mlx` or `SPEECH_SERVER=speaches` overrides the choice. To use a speech server on another machine, set `MLX_URL` or `SPEACHES_URL` to it; no local server is started then.

What differs with Speaches: the whole question is transcribed after you stop speaking instead of while you speak, the voice cannot cough, sigh or laugh (the patient is told to write spoken words only), and each case speaks with its own Kokoro voice. Neither speech path has been run or timed since this rework; the Speaches models were used on this project before, with Whisper `base.en` taking 1 to 2 s for a 7 s question and Kokoro 1.5 to 1.7 s per sentence in Docker on an M1 Pro.

**LLM.** `ANTHROPIC_MODEL` picks the model (`claude-haiku-5-5` is the fastest; `claude-opus-5-5` is slower and stronger). Extended thinking stays off because the LiveKit Anthropic plugin does not enable it. For a fully local setup, set `LLM_PROVIDER=ollama`; the setup step then pulls `llama3.2:1b` and creates `vip-patient` from it with a 4096-token context, because Ollama otherwise loads the model with its largest context, which took 6 GB of memory here. No Anthropic key is needed in that case. The small model places the sound tags unreliably and does not move the avatar.

**Speech to text (mlx-audio).** Audio is sent over a websocket while you speak and partial transcripts come back during the sentence. The server runs its own voice activity detection and only transcribes while someone is speaking. In this mode the server ignores the vocabulary of the case and detects the language itself, so drug names may be misspelled. A model whose name contains neither `streaming` nor `realtime`, for example `MLX_STT_MODEL=mlx-community/whisper-large-v3-turbo-q4` (about 460 MB), is used differently: the whole question is uploaded after you stop speaking, together with the drug names and conditions of the case as a prompt.

**Text to speech (mlx-audio).** The patient is told to write `[cough]`, `[sigh]`, `[sniff]`, `[groan]`, `[gasp]`, `[clear throat]`, `[chuckle]` or `[laugh]`, and the model voices them. There is no sneeze. The tags are removed from the transcript. Each sentence is synthesized as a whole before it plays, and the next sentence is generated while the current one plays. On an M1 Pro a 4.5 s sentence took 1.7 to 2.1 s, so only the first sentence of a reply waits. `MLX_TTS_STREAM=on` plays audio in pieces of about half a second while the sentence is still being generated, but Chatterbox then regenerates the whole sentence for every piece: the same sentence took 4 s, the pieces fell up to 1.3 s behind playback, and the joins between pieces are audible. The request is closed when you interrupt, which stops generation on the server. Every patient has the same built-in voice, whatever their sex, and the model is English only.

On the Mac, speech to text and text to speech share one GPU and one server process.

### Turn-taking

The agent uses LiveKit's hosted turn detector with a local fallback and adaptive interruption in both `dev` and `start` mode, waits 0.3 to 2 s after you stop speaking, and resumes its sentence when an interruption turns out to be a cough or background noise. LLM requests time out after 8 s; a speech request times out when no audio arrives for 15 s. Failures show up under Errors in the debug panel, next to the measured end-to-end response time of each turn.

## Commands

```bash
pnpm dev          # setup, then web app, agent worker and speech server
pnpm dev:setup    # only the setup step
pnpm dev:web      # only the Nuxt dev server on http://localhost:3000
pnpm dev:agent    # only the agent worker, in watch mode
pnpm dev:speech   # only the speech server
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

`GET /api/patients` returns all patients from SQLite with their facts and `avatarModel` details, including the public model URL.
`GET /api/patients/:id` returns one patient with the same fields or 404.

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
scripts/  setup, avatar download and the speech server launcher
```

The `~engine` and `~shared` aliases are defined in `nuxt.config.ts`, `agent/tsconfig.json` and `vitest.config.ts`. Change all three together.
