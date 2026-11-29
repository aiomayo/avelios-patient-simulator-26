<div align="center">

<img src="docs/readme/hero.webp" width="320" alt="Game case and disc: Avelios Patient Simulator 26" />

# Avelios Patient Simulator 26

**Talk to a virtual patient. Examine them. Commit to a diagnosis. Get scored.**

A voice-first training app for medical students.<br />
In the code it goes by **VIP**, the Virtual Interview Patient.

<p>
  <img src="https://img.shields.io/badge/Nuxt-4-00DC82?style=flat-square&logo=nuxt&logoColor=white" alt="Nuxt 4" />
  <img src="https://img.shields.io/badge/Vue-3-4FC08D?style=flat-square&logo=vuedotjs&logoColor=white" alt="Vue 3" />
  <img src="https://img.shields.io/badge/TypeScript-6-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 6" />
  <img src="https://img.shields.io/badge/LiveKit-Agents-0F766E?style=flat-square" alt="LiveKit Agents" />
  <img src="https://img.shields.io/badge/Claude-Haiku%20%2B%20Opus-D97757?style=flat-square&logo=claude&logoColor=white" alt="Claude Haiku and Opus" />
  <img src="https://img.shields.io/badge/SQLite-Drizzle-003B57?style=flat-square&logo=sqlite&logoColor=white" alt="SQLite with Drizzle" />
  <img src="https://img.shields.io/badge/licence-MIT-0F766E?style=flat-square" alt="MIT licence" />
</p>

[The consultation](#the-consultation) ·
[Features](#features) ·
[Quick start](#quick-start) ·
[How it works](#how-it-works) ·
[Patients](#patients-and-transparency) ·
[Debrief](#the-debrief) ·
[Reference](#reference)

<br />

<img src="docs/readme/demo.gif" width="100%" alt="Demo: the student asks Gertrud to hold out both arms, she raises them and then answers a question about her medical conditions" />

<sub>Nine seconds of the built-in simulated interview. The patient raises her arms when asked and keeps answering.</sub>

</div>

<br />

## The consultation

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/readme/home.webp" alt="Patient list with eight patients" />
      <br />
      <b>1 · Choose a patient</b>
      <br />
      Eight seeded patients, two settings, three levels of difficulty.
    </td>
    <td width="50%" valign="top">
      <img src="docs/readme/kit.webp" alt="Interview screen with the instrument tray open and two readings taken" />
      <br />
      <b>2 · Interview and examine</b>
      <br />
      Speak or type. Take a pulse, a blood pressure, an oxygen saturation or a temperature.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/readme/diagnosis.webp" alt="Diagnosis form on a clipboard, filled in" />
      <br />
      <b>3 · Commit to a diagnosis</b>
      <br />
      Working diagnosis, differentials, treatment and your reasoning.
    </td>
    <td width="50%" valign="top">
      <img src="docs/readme/debrief.webp" alt="Debrief with a score of 78 percent and feedback on each part of the answer" />
      <br />
      <b>4 · Read the debrief</b>
      <br />
      A score, feedback on each part and up to three things to do next time.
    </td>
  </tr>
</table>

## Features

<table>
  <tr>
    <td width="50%" valign="top">
      <b>🎙️ A real conversation</b><br />
      Speak in your own words and interrupt whenever you like. On a Mac the patient can cough, sigh and laugh. Typing works too.
    </td>
    <td width="50%" valign="top">
      <b>🧍 A patient with a body</b><br />
      A 3D avatar with lip-sync. Ask for both arms straight out and the view widens to show them.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <b>👀 The patient can see you</b><br />
      Turn on the webcam and say "do what I do". The patient looks at up to three snapshots and copies your pose.
    </td>
    <td valign="top">
      <b>🩺 An instrument kit</b><br />
      Pulse check, blood pressure cuff, pulse oximeter, thermometer. The debrief tells you which ones the case called for.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <b>🤐 Facts you have to earn</b><br />
      Each fact has a transparency from 0 to 1. Some are volunteered, some need the right question, some are dodged.
    </td>
    <td valign="top">
      <b>📊 A scored debrief</b><br />
      Diagnosis 50, differentials 20, treatment 15, reasoning 15. Plus how much you talked and how many questions were open.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <b>✍️ A patient editor</b><br />
      Edit every field by hand, or describe a patient in one line and let Claude write the file. Upload your own 3D model.
    </td>
    <td valign="top">
      <b>🗣️ A voice of their own</b><br />
      On Apple Silicon the voice is cloned from a reference clip. Give a patient a 5 to 15 second sample to change it.
    </td>
  </tr>
  <tr>
    <td valign="top">
      <b>🕘 A history</b><br />
      Every finished consultation is saved with its transcript, readings and review. Open any of them again.
    </td>
    <td valign="top">
      <b>🔍 A debug panel</b><br />
      Which models are running, the response time of every turn, and any errors. Press <kbd>D</kbd>.
    </td>
  </tr>
</table>

## Quick start

| You need                     | For                                              |
| ---------------------------- | ------------------------------------------------ |
| Node.js 24                   | `nvm use` reads `.nvmrc`                         |
| pnpm                         | The version is pinned in `package.json`          |
| A LiveKit Cloud project      | Audio rooms and turn detection                   |
| An Anthropic API key         | Patient replies, the debrief and patient writing |
| Apple Silicon Mac, or Docker | The speech models run on your machine            |

```bash
pnpm install
pnpm dev
```

`pnpm dev` creates `.env` from `.env.example`, asks in the terminal for the keys that are still empty, and then starts three processes: the web app on <http://localhost:3000>, the agent and the speech server.

- **LiveKit Cloud:** create a project at <https://cloud.livekit.io> and an API key in its settings. That gives `LIVEKIT_URL`, `LIVEKIT_API_KEY` and `LIVEKIT_API_SECRET`.
- **Anthropic:** `ANTHROPIC_API_KEY` from <https://console.anthropic.com>.

> [!TIP]
> **No keys yet?** Run `pnpm dev:web` and open <http://localhost:3000/interview/gertrud-heart-attack?simulate=1>. A scripted interview plays without LiveKit, a microphone or any model. The instruments, the diagnosis form and the history work. Only the written review needs an Anthropic key. Dev mode only.

> [!NOTE]
> The first start downloads the speech models: about 760 MB and 420 MB on a Mac, or the Speaches image and its models in Docker. The first conversation can take several minutes to become possible. Later starts reuse the caches.

## How it works

```mermaid
flowchart LR
  student(["🧑‍⚕️ Student<br/>in the browser"])
  livekit(("LiveKit<br/>Cloud"))

  subgraph local["Your machine"]
    web["<b>Web app</b><br/>Nuxt + Nitro · :3000"]
    agent["<b>Agent</b><br/>LiveKit Agents worker"]
    db[("<b>SQLite</b><br/>patients · sessions")]
    speech["<b>Speech server</b><br/>mlx-audio or Speaches"]
  end

  claude["<b>Claude API</b>"]

  student <-->|"pages and API"| web
  student <-->|"audio"| livekit
  livekit <-->|"audio"| agent
  web --> db
  agent --> db
  agent -->|"speech to text<br/>text to speech"| speech
  web -->|"debrief<br/>patient writing"| claude
  agent -->|"patient replies"| claude
```

The rules of the app (prompts, scoring, limits, schemas) live in `engine/` as pure TypeScript. The web app and the agent both import it.

**One turn of the conversation:**

```mermaid
sequenceDiagram
  actor S as Student
  participant B as Browser
  participant A as Agent
  participant V as Speech server
  participant C as Claude

  S->>B: asks a question
  B->>A: audio through LiveKit
  A->>V: audio stream
  V-->>A: transcript
  A->>C: patient file and conversation
  C-->>A: reply, optionally move_body or look_at_student
  A-)B: body movement over RPC
  A->>V: one sentence at a time
  V-->>A: speech audio
  A->>B: audio and transcript
  B->>S: the avatar speaks with lip-sync
```

| Step            | Apple Silicon (mlx-audio)                 | Elsewhere (Speaches in Docker)   |
| --------------- | ----------------------------------------- | -------------------------------- |
| Voice activity  | Silero, inside the agent                  | Silero, inside the agent         |
| Turn detection  | LiveKit's detector, with a local fallback | Same                             |
| Speech to text  | `nemotron-3.5-asr-streaming-0.6b-8bit`    | `faster-whisper-base.en`         |
| Patient replies | `claude-haiku-5-5`                        | Same                             |
| Text to speech  | `chatterbox-turbo-4bit`, cloned voice     | `Kokoro-82M`, one voice per case |
| Review          | `claude-opus-5-5`                         | Same                             |

## Patients and transparency

A patient file holds the admission note, vitals, medications, what counts as a correct diagnosis, and what the patient knows. Each fact carries a transparency slider.

<img src="docs/readme/personas.webp" alt="Patient editor showing facts with transparency sliders" />

<br />

| Transparency | The patient…                     |
| :----------: | -------------------------------- |
|    **1**     | brings it up without being asked |
|  in between  | shares it only when asked        |
|    **0**     | avoids it even when asked        |

Changes are stored in SQLite and apply to the next interview. New patients can come from the "Add" button, or from Claude with a one-line brief.

<details>
<summary><b>The eight seeded patients</b></summary>

<br />

| Patient               | Age | Setting              | Level        |
| --------------------- | :-: | -------------------- | ------------ |
| Gertrud Müller        | 78  | Emergency department | Foundation   |
| Tom Ritter            | 23  | Emergency department | Foundation   |
| Doomguy               | 39  | General practice     | Foundation   |
| SpongeBob SquarePants | 32  | General practice     | Foundation   |
| Steffan Weber         | 41  | General practice     | Intermediate |
| Sara Fuchs            | 17  | Emergency department | Intermediate |
| Jürgen Franke         | 82  | General practice     | Intermediate |
| Theresa Berger        | 32  | Emergency department | Advanced     |

They are defined in `engine/config/cases.ts` and seeded once into an empty database.

</details>

## The debrief

<table>
  <tr>
    <td width="42%" valign="top">

**How the score is built**

| Part              | Weight |
| ----------------- | :----: |
| Working diagnosis |   50   |
| Differentials     |   20   |
| Treatment         |   15   |
| Reasoning         |   15   |

A close diagnosis earns half of its part. Parts that a case does not define are left out and the rest is rescaled.

**Who decides what**

- **Claude** judges the diagnosis, the differentials and the reasoning against the patient file, and writes the feedback.
- **The app** checks the treatment and the measurements against the patient file and computes the score.

**Also on the page**

- Given, missed and rightly left out medications
- Each instrument: well chosen, not needed, missed or rightly skipped
- Duration, open and closed questions, your share of the talking

</td>
    <td valign="top">
      <img src="docs/readme/debrief-full.webp" alt="Full debrief page with score, feedback, conversation statistics and vitals verdicts" />
    </td>
  </tr>
</table>

Every finished consultation lands on the History page and can be opened again.

<img src="docs/readme/history.webp" alt="History page listing three past consultations" />

## Keyboard shortcuts

During an interview:

|     Key      | Action                                    |
| :----------: | ----------------------------------------- |
| <kbd>M</kbd> | Mute or unmute the microphone             |
| <kbd>C</kbd> | Turn the camera on or off                 |
| <kbd>K</kbd> | Open or close the instrument kit          |
| <kbd>E</kbd> | End the interview                         |
| <kbd>D</kbd> | Debug panel (dev mode, or add `?debug=1`) |

## Reference

<details>
<summary><b>Configuration</b></summary>

<br />

All settings are in `.env`. The defaults are in `.env.example`.

| Variable                                               | Default                                 | Purpose                                                          |
| ------------------------------------------------------ | --------------------------------------- | ---------------------------------------------------------------- |
| `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` | none                                    | The LiveKit Cloud project                                        |
| `LLM_PROVIDER`                                         | `anthropic`                             | `anthropic` or `ollama`, for the patient's replies               |
| `ANTHROPIC_API_KEY`                                    | none                                    | Replies, debrief and patient writing                             |
| `ANTHROPIC_MODEL`                                      | `claude-haiku-5-5`                      | Model for the patient's replies                                  |
| `DEBRIEF_MODEL`                                        | `claude-opus-5-5`                       | Model for the debrief and for patient writing                    |
| `OLLAMA_URL`, `OLLAMA_MODEL`                           | `http://localhost:11434`, `vip-patient` | The local LLM                                                    |
| `SPEECH_SERVER`                                        | `auto`                                  | `auto`, `mlx` or `speaches`                                      |
| `MLX_URL`                                              | `http://localhost:8001`                 | Point it at another machine and no local server is started       |
| `MLX_STT_MODEL`, `MLX_TTS_MODEL`                       | see the table above                     | Speech models on mlx-audio                                       |
| `MLX_TTS_STREAM`                                       | `auto`                                  | `on` plays speech in half-second pieces; see the timings below   |
| `SPEACHES_URL`                                         | `http://localhost:8000`                 | Same as `MLX_URL`, for Speaches                                  |
| `SPEACHES_STT_MODEL`, `SPEACHES_TTS_MODEL`             | see the table above                     | Speech models on Speaches                                        |
| `SPEACHES_PORT`                                        | `8000`                                  | Host port of the Docker container. Not in `.env.example`         |
| `AVATAR_CONTROL`                                       | `auto`                                  | Lets the LLM move the avatar. On with Anthropic, off with Ollama |
| `CAMERA_CONTROL`                                       | on                                      | `off` hides the webcam from the LLM. Not in `.env.example`       |
| `DATABASE_URL`                                         | `.data/vip.sqlite`                      | Path of the SQLite file                                          |

**Running the LLM locally.** With `LLM_PROVIDER=ollama` the setup step pulls `llama3.2:1b` and creates `vip-patient` from it with a 4096-token context. Ollama otherwise loads the model with its largest context, which took 6 GB of memory here. The small model places the sound tags unreliably, does not move the avatar and cannot use the camera. The debrief and patient writing still need an Anthropic key.

</details>

<details>
<summary><b>Commands</b></summary>

<br />

```bash
pnpm dev          # setup, then web app, agent and speech server
pnpm dev:setup    # only the setup step
pnpm dev:web      # only the Nuxt dev server
pnpm dev:agent    # only the agent, in watch mode
pnpm dev:speech   # only the speech server
pnpm build        # production build into .output/
pnpm test         # Vitest
pnpm lint         # ESLint and Oxfmt check
pnpm typecheck    # nuxt typecheck, then tsc for agent, engine and shared
pnpm db:generate  # new migration after changing database/schema.ts
pnpm avatars      # download the three stock 3D models again (--force)
pnpm medications  # download the medication photos
pnpm exec oxfmt   # format all files
```

</details>

<details>
<summary><b>API</b></summary>

<br />

| Route                                        | What it does                                                         |
| -------------------------------------------- | -------------------------------------------------------------------- |
| `GET /api/health`                            | `{ "status": "ok", "time": "<ISO date>" }`                           |
| `GET /api/cases`                             | Student-facing summary of every patient                              |
| `GET /api/cases/:id/admission`               | Complaint, triage note and the background shown during the interview |
| `POST /api/cases/:id/measure`                | `{ instrument }` → one reading. 404 when the case has none           |
| `POST /api/cases/:id/vitals-review`          | Verdict for each instrument. No LLM involved                         |
| `POST /api/cases/:id/diagnosis-review`       | Claude judges the answer, the app scores it                          |
| `GET /api/personas`                          | Full patient files, for the editor                                   |
| `PUT /api/personas/:id`                      | Create or replace a patient. 400 when the body is not valid          |
| `DELETE /api/personas/:id`                   | 204, or 404 for an unknown id                                        |
| `POST /api/personas/generate`                | `{ instruction }` → new patients written by Claude                   |
| `POST /api/personas/edit`                    | `{ instruction, draft }` → an edited draft                           |
| `GET /api/sessions`                          | The 200 most recent consultations                                    |
| `POST /api/sessions`                         | Save a finished consultation. 201                                    |
| `GET /api/sessions/:id`                      | One consultation with transcript and review                          |
| `PATCH /api/sessions/:id`                    | Add the answer or a review. 204                                      |
| `GET /api/medications`                       | The medication catalogue                                             |
| `POST /api/avatars`                          | Upload a `.glb` model. 413 too large, 422 not usable                 |
| `POST /api/voice-samples`                    | Upload a voice sample. 413 too large, 422 not usable                 |
| `POST /api/livekit/token`                    | `{ room, identity, caseId? }` → `{ token, url }`, valid 10 minutes   |
| `GET /avatars/:file`, `/voice-samples/:file` | Serve bundled and uploaded files                                     |

```bash
curl -X POST http://localhost:3000/api/livekit/token \
  -H 'content-type: application/json' \
  -d '{"room":"test-room","identity":"student-1"}'
```

The token route returns 400 for an invalid body, 404 for an unknown `caseId` and 503 when the LiveKit keys are missing.

</details>

<details>
<summary><b>Database</b></summary>

<br />

SQLite through better-sqlite3 and Drizzle. It holds patients, the medication catalogue and saved consultations.

- When the web server starts it applies pending migrations from `drizzle/`.
- If there are no patients it seeds the eight default cases from `engine/config/cases.ts`.
- After that the database owns the data. Edits and deletions persist, and deleted defaults are not seeded again.
- To start over, delete the database file.
- The agent reads patients from the same file.

After changing `database/schema.ts`, run `pnpm db:generate` and commit the new migration.

**3D models.** The models of the default cases are committed in `public/avatars/`. To give a default case a new model, put the `.glb` there and set `avatar.model` and `avatar.rig` in `engine/config/cases.ts`. A test in `database/seedModels.test.ts` fails when a default case points to a model that is missing or has a different rig. Models uploaded in the editor go to `.data/avatars/` and are not committed.

</details>

<details>
<summary><b>Speech servers and measured timings</b></summary>

<br />

The speech server is picked by machine. `SPEECH_SERVER=mlx` or `SPEECH_SERVER=speaches` overrides the choice.

**Apple Silicon: [mlx-audio](https://github.com/Blaizzy/mlx-audio).** It runs through [uv](https://docs.astral.sh/uv/), which brings its own Python. When uv is not installed it is downloaded into `.uv/`. Speech to text and text to speech share one GPU and one server process.

- _Speech to text._ Audio is sent over a websocket while you speak and partial transcripts come back during the sentence. In this mode the server ignores the vocabulary of the case and detects the language itself, so drug names may be misspelled. A model whose name contains neither `streaming` nor `realtime`, for example `mlx-community/whisper-large-v3-turbo-q4` (about 460 MB), is used differently: the whole question is uploaded after you stop speaking, with the drug names and conditions of the case as a prompt.
- _Text to speech._ The voice is cloned from a reference clip: the patient's own sample when there is one, otherwise a bundled female or male clip in `agent/voices/`. The patient is told to write `[cough]`, `[sigh]`, `[sniff]`, `[groan]`, `[gasp]`, `[clear throat]`, `[chuckle]` or `[laugh]`, and the model voices them. The tags are removed from the transcript. The model is English only.
- _Timing._ Each sentence is synthesized as a whole before it plays, and the next one is generated while the current one plays. On an M1 Pro a 4.5 s sentence took 1.7 to 2.1 s, so only the first sentence of a reply waits. With `MLX_TTS_STREAM=on` the same sentence took 4 s, the pieces fell up to 1.3 s behind playback, and the joins were audible.

**Linux, Windows and Intel Macs: [Speaches](https://speaches.ai) in Docker** (`compose.yaml`), on the CPU. Docker has to be installed and running.

- The whole question is transcribed after you stop speaking.
- The voice cannot cough, sigh or laugh, so the patient is told to write spoken words only.
- Each case speaks with its own Kokoro voice.
- Measured earlier on this project, in Docker on an M1 Pro: Whisper `base.en` took 1 to 2 s for a 7 s question and Kokoro 1.5 to 1.7 s per sentence.

> [!IMPORTANT]
> Neither speech path has been timed again since the speech rework. Treat the numbers as a guide.

</details>

<details>
<summary><b>Turn-taking and timeouts</b></summary>

<br />

- The agent uses LiveKit's hosted turn detector with a local fallback, and adaptive interruption.
- It waits 0.3 to 2 s after you stop speaking.
- When an interruption turns out to be a cough or background noise, the patient resumes the sentence.
- An LLM request times out after 8 s. A speech request times out when no audio arrives for 15 s.
- Failures show up under Errors in the debug panel, next to the response time of each turn.

</details>

<details>
<summary><b>Project structure</b></summary>

<br />

```
app/       Nuxt frontend: pages, components, composables, Pinia stores
server/    Nitro API routes and the database plugin
agent/     LiveKit Agents worker, with its own tsconfig
engine/    pure business logic: schemas/, domain/, config/
shared/    types, constants and schemas used everywhere
database/  SQLite schema, client, migration runner and repositories
drizzle/   generated migrations
scripts/   setup, speech server launcher, avatar and medication downloads
public/    3D models, medication photos, cover art
docs/      images for this README
```

- **`engine/` stays pure.** ESLint rejects imports of Nuxt, Vue, Node I/O, LiveKit and the database there, so every rule of the app can be tested without a server.
- **Aliases.** `~engine`, `~shared` and `~database` are defined in `nuxt.config.ts`, `agent/tsconfig.json` and `vitest.config.ts`. Change all three together.

</details>

## Built with

| Layer    | Tools                                                                                   |
| -------- | --------------------------------------------------------------------------------------- |
| Frontend | Nuxt 4, Vue 3, Nuxt UI, Tailwind CSS 4, Pinia                                           |
| Avatar   | three.js, [TalkingHead](https://github.com/met4citizen/TalkingHead), HeadAudio lip-sync |
| Voice    | LiveKit Agents, mlx-audio or Speaches                                                   |
| LLM      | Claude through the Anthropic SDK and the LiveKit plugin, or Ollama                      |
| Data     | SQLite, better-sqlite3, Drizzle ORM, Zod                                                |
| Quality  | TypeScript 6, Vitest, ESLint, Oxfmt                                                     |

## Before you deploy

> [!WARNING]
> The API has no authentication yet. Anyone who can reach `POST /api/livekit/token` gets a token for any room and identity, and the patient routes accept edits from anyone. Add authentication before you put this on a public address.

## Licence and credits

[MIT](LICENSE) © 2026 Sebastian Stepper, Manuel Kienlein, Felix Hahn

- The avatar runs on [TalkingHead](https://github.com/met4citizen/TalkingHead) by met4citizen. `pnpm avatars` downloads three stock models from that project.
- Medication photos come from [Wikimedia Commons](https://commons.wikimedia.org).
