# Leader Hub – gamified onboarding journey for new leaders

A prototype for the hackathon "New Leader gamified onboarding journey" (3–4 Dec 2026).
New leaders follow one journey of **levels → missions → steps** instead of searching scattered systems.
Steps mix articles, videos, podcasts, learning modules, quizzes, decision scenarios, reflections,
real-life actions, discovery tasks and an AI assistant. The app is in **Czech and English** and works on PC and mobile.

## Team & members

- Team: 42Power
- Members: TODO

## Features

- **Your first 90 days:** the journey is a timeline guide in five phases (Week 1, Days 8–30, Days 31–60, Days 61–90, Day 90) plus "When it comes up" for yearly events, which is always open. Each mission is a short quiz with explanations, a real situation to decide and a checklist for the week. XP, ranks, badges, daily streak and celebrations stay; the next phase unlocks when the required missions are done.
- **Personalisation:** first-time vs experienced leader (a mission can be limited to one group with `audience`) and up to 3 priority topics, which are marked "For you".
- **Mixed content:** videos and audio from `data/raw/` play inside missions; slides, PDFs and documents open from mission steps.
- **AI assistant (RAG):** splits all materials into chunks, finds the best ones with hybrid search (BM25 word stems + character n-grams, Czech and English) and answers with numbered citations [1] that link to the sources. It keeps the conversation history. With `LLM_API_KEY` Claude writes search queries and a short written answer from the retrieved chunks only; without a key it answers with the best matching sentences.
- **Admin view:** edit, add, move, remove and replace levels, missions and steps; create a new journey; see progress and mission ratings.
- **Measurable:** completion, timestamps, XP and 1–5 star feedback per mission are shown in the admin view.
- **Knowledge library (`#/library`):** browse and filter all processed materials. Click anywhere on a card to see its details (a direct link is `#/library/<id>`; old `library.html` links redirect here). PDFs, video, audio, images and text open in a new browser tab; Word, PowerPoint and Excel files download with their original name (`/media/<id>?download=1` always downloads). Every file gets a clean title, a summary and readable text (no timestamps, slide numbers or OCR noise).
- **Drive through time (`#/drive`):** a side-scrolling drive through 130 years of Škoda history, from the Slavia bicycle (1895) to the electric Enyaq and Elroq. Hold → / Gas to drive and ← / Brake to slow down; every event you pass goes into a logbook (a headline plus a few sentences), yellow safety zones reward slowing down, and each of the 11 eras ends with a question in a popup, with an explanation, a takeaway for leaders and links to read more. Each question is a milestone saved on the server for your account; the start screen shows your milestones and lets you continue from the first era you have not earned yet. Only full drives from 1895 count for the best score. The occupation years are a sober stage without a points race. Works with a keyboard or the on-screen pedals on a phone. Content: `config/game/history.json`.
- **Week game (`#/play`):** two weeks ("Your first week", "Vacation season") played as situation cards that arrive like chat messages. For each card you choose who to involve and what to do. You score points for good actions and for asking the right person, team trust goes up or down, perfect cards in a row build a streak, and some choices come back later in the week. Every card is tied to a company-compass pillar and links to its source documents. The same weeks are missions in the journey; one star completes the step.
- **Leader on Duty (`#/duty`, by Alex and Denis):** run shifts on a plant map. Send team members with the right skills to incidents, meetings and requests, answer email quests, and make decisions by company rules; good and bad calls come back as bonus activities or follow-ups. Six levels with three stars each, a knowledge test that lets experienced leaders skip levels, a quiz for the third star, Who's who, a handbook and a demo Škoda Shop voucher. It uses the Leader Hub login and language, and progress is saved on the server for your account. Best on a computer. Content: `config/duty/` (check it with `make check`, Node.js 18+); admins can edit it at `/web/duty/admin.html`.
- **Škoda Training Academy (`#/academy`, by johtadro):** drive a car around a 2D campus to 100 checkpoints in 10 chapters. At each stop you make a leadership decision; wrong spending, low health or low team wellbeing gives a warning and a Crash Exam. The AI coach ("✨ AI coach", exam questions and chapter debriefs) uses Claude through Leader Hub when `LLM_API_KEY` is set, and a built-in rule-based coach otherwise. It uses the Leader Hub login and language (English and Czech), and progress is saved on the server for your account. Best on a computer (W A S D to drive). Game: `web/academy/`.
- **Speed round "Who do you call?":** 5 quick questions with a 10-second timer: which person helps with a topic. Your best score is kept in the browser.
- **My people (`#/people`):** your manager, your team and key contacts with their room, topics to ask them about, phone and email links, and whether they are at work now (from their working hours, Prague time). You meet people by playing the week. Your private note shows on the card, you can change the "ask about" topics to your own, mark a 1:1 as done, and add more people from a synthetic company directory ("Add people", `config/game/directory.json`). The cast and contact details are synthetic (`example.com`, `+420 555 …`) and adapted from Alex's Leader on Duty prototype.
- **Uploads:** logged-in users can upload their own files ("Upload files" in the library, max 50 MB). They are saved to `data/uploads/`, indexed by the same pipeline and sorted into topics: the topic chosen on upload, else the keyword rules, else Claude when `LLM_API_KEY` is set. Owners and admins can delete uploads.

## Prerequisites

- Linux, macOS or WSL (Ubuntu) with `make`, `bash` and Python 3.10+.
- For full ingestion: FFmpeg and Tesseract (with `eng` and `ces`). `make setup` installs them on Debian/Ubuntu/WSL with `sudo apt-get`.
- The app itself only needs Python 3.10+ (standard library). The optional AI answers need the `anthropic` package (installed by `make setup`).

## Setup

1. Clone the repository.
2. Copy `.env.example` to `.env` and change the values if needed. Without `.env` the app falls back to the dummy values in `.env.example`.
   ```sh
   cp .env.example .env
   ```
3. Download the provided files from Slack into `data/raw/`. Keep their names and contents unchanged.
4. Install dependencies:
   ```sh
   make setup
   ```

Use synthetic or mock data only. Keep secrets in `.env`, never in Git.

## Run pipeline

```sh
make ingest
```

Reads every file in `data/raw/` and `data/uploads/` (documents, slides, PDFs, images with OCR, audio and video with speech-to-text),
detects language and topics, and writes the index to `data/processed/` (`documents.json`, `filters.json`, `manifest.json`).
Unchanged files are reused, so later runs are fast. Do not edit generated data by hand. Details: `docs/ingestion.md`.

## Run app

```sh
make run
```

- URL: http://127.0.0.1:8000/web/ (library: http://127.0.0.1:8000/web/#/library). `make run` opens it in your browser (from WSL: the Windows browser); skip that with `make run WEB_OPEN=0`.
- Run the commands in this order: `make setup`, `make ingest`, `make run`. `make run` stops with a message when `.venv` (from `make setup`) or `data/processed/` (from `make ingest`) is missing.
- Use another port: `make run WEB_PORT=8080`
- Start the app with the `.venv` Python (`make run`). Another Python can serve pages, but uploaded PDFs, Office files, images and audio then fail with "package is not installed". On Windows, run it through WSL; the Claude preview config `leader-hub-wsl` does this.
- A file whose extraction failed is tried again on the next ingest or upload.

### Test login

Dummy accounts come from `.env` (or `.env.example` when `.env` is missing):

| Role | Username | Password | Variables |
|---|---|---|---|
| Leader (plays the journey) | `leader` | `leader123` | `APP_DEMO_USER`, `APP_DEMO_PASSWORD` |
| Admin (edits content, sees stats) | `admin` | `changeme` | `APP_ADMIN_USER`, `APP_ADMIN_PASSWORD` |

Progress and admin edits are stored in `data/state/` (ignored by Git). Delete that folder to start fresh.

## Tests

```sh
make test
```

Runs the ingestion tests, the journey tests (game rules, storage, API security, media streaming) and the library tests (text cleaning, retrieval, assistant, uploads API) and the week game tests (`tests/test_week.py`: card rules, stars, notes, journey step, people API).

## Architecture

```text
data/raw/ + data/uploads/ ──make ingest (pipelines/ingest.py, textclean.py)──┐
                         ──► data/processed/documents.json ─┐
config/journeys/*.json (seed journey) ─────────────────────┤
config/categories.json (topics) ───────────────────────────┤
config/game/ (people, company compass, weeks/*.json) ──────┤
config/duty/ (Leader on Duty levels, team, rules, quiz) ───┤
                                                           ▼
                         src/leaderhub (Python standard library server)
                         ├─ server.py     JSON API, login, static files, media streaming
                         ├─ game.py       XP, unlocking, badges, streaks, validation
                         ├─ store.py      journeys, progress and players (data/state/), document index
                         ├─ week.py       week card game rules, people notes
                         ├─ duty.py       Leader on Duty content files and progress
                         ├─ academy.py    Training Academy progress and AI coach (Claude)
                         ├─ rag.py        chunking + hybrid retrieval (BM25 + n-grams, RRF)
                         ├─ assistant.py  RAG answers with citations, optional Claude
                         ├─ uploads.py    library uploads, background indexing
                         └─ paths.py      imports the pipeline for the server
                                                           ▼
                         web/ (vanilla JS, no build step)
                         ├─ index.html + js/journey.js   journey map, mission player, admin, assistant
                         ├─ js/library.js + css/library.css knowledge library (#/library, markup in index.html)
                         ├─ js/play.js + css/play.css     My people and the week card game
                         ├─ js/drive.js, js/duty-view.js  Drive through time; the frame for Leader on Duty
                         ├─ js/academy-view.js            the frame for Škoda Training Academy
                         ├─ duty/                         Leader on Duty game (its own HTML, CSS and ES modules)
                         ├─ academy/                      Škoda Training Academy game (HTML, CSS, one script)
                         ├─ js/shell.js                  shared sidebar, mobile drawer, prototype links
                         └─ css/brand.css                Škoda design tokens and shared components
                            css/journey.css, library.css page-specific styles

prototypes/<id>/prototype.json ──► GET /api/prototypes ──► "Prototypes" links in the sidebar
```

- The seed journey is in `config/journeys/new-leader.json`. The schema is in `config/journeys/README.md`.
- Admin edits are saved to `data/state/journeys/<id>.json` and override the seed. "Reset to seed" removes the override.
- The server only serves `web/`, the three processed JSON files and media files that are listed in the index.
- On `127.0.0.1` the server only accepts `localhost`/`127.0.0.1` Host headers. To listen on another address (for example to show the app on a phone), create `.env` with your own passwords first; the server refuses to start with the `.env.example` passwords.
- Library API: `GET /api/library/uploads` (jobs and status), `POST /api/library/uploads?name=<file>&topic=<id>` (body: the file as `application/octet-stream`), `DELETE /api/library/uploads/<doc_id>`. `documents.json` records have a `text` field with the cleaned full text.
- Game API: `GET /api/people`, `PUT /api/people/<id>` (`{note, status, topics}`; `topics: null` resets them), `GET /api/directory`, `POST /api/people` (`{id}` from the directory), `DELETE /api/people/<id>` (added people only), `GET /api/weeks`, `GET /api/weeks/<id>`, `POST /api/weeks/<id>/start`, `POST /api/weeks/<id>/play` (`{person, action}`), `GET /api/history` (drive game content without answers, plus your milestones), `POST /api/history/answer` (`{era, choice}`; checked on the server), `POST /api/history/finish` (`{score, right, time, full}`). Action scores are not sent to the browser; a week step is completed only by the server when a run ends with at least one star.
- Leader on Duty API: `GET /api/duty/content/<file>` (`journey.json`, `levels/<id>.json`, …), `PUT /api/duty/content/<file>` (admins), `GET`/`PUT /api/duty/progress` (the game's progress object; the server keeps known fields only and caps values), `GET /api/duty/summary` (XP, stars and levels played for the Games tile). The game simulation runs in the browser. `/web/duty/` may be framed by Leader Hub itself only.
- Training Academy API: `GET`/`PUT /api/academy/progress` (the game's saves, `{campus, field}`, max 200 KB), `GET /api/academy/summary` (chapters and tasks done for the Games tile), `POST /api/academy/coach` (`{prompt, kind}` with `kind` `text` or `exam`; returns `{content}`, 503 without `LLM_API_KEY`, one call every 2 seconds per user, shared with the assistant). The system prompt is fixed on the server. `/web/academy/` may be framed by Leader Hub itself only.
- People are stored as JSON. The cast (names, roles, rooms, working hours, dummy phone and email, topics) is in `config/game/people.json`. What each user has done (met status, private notes, own topics, added contacts, week results) is in `data/state/players/<user>.json`, which is not committed. Weeks are in `config/game/weeks/*.json`; the schema is in `config/game/README.md`.
- Quiz answers are not sent to leaders; the server returns the feedback after each answer. The assistant accepts one question every 2 seconds per user.
- Work plan and demo script: `docs/PLAN.md`. Design contract and rendered evidence: `docs/design/`.

## Other team prototypes

Leader Hub (`make run`) is the main app. Leader on Duty and Škoda Training Academy are now part of it (see above). Teammates' other prototypes are kept in `prototypes/`, one folder each, and appear as links under "Prototypes" in the Leader Hub sidebar:

| Folder | Author | Run |
|---|---|---|
| `prototypes/manager-simulator/` (dialogue game) | Denis | Served by Leader Hub at `/prototypes/manager-simulator/index.html` |

To remove a prototype, delete its folder; see [prototypes/README.md](prototypes/README.md).

## Known limitations

- Users and sessions are a simple prototype: two accounts from `.env`, sessions in memory (a restart logs everyone out).
- Progress is stored in JSON files, which is fine for a demo but not for many concurrent users.
- Topic tagging is keyword-based (plus Claude for uploads when a key is set); some documents need manual review.
- Uploaded audio and video need FFmpeg and Whisper on the server, like `make ingest`.
- Video text that is only shown on screen (not spoken) is not indexed.
- The assistant without `LLM_API_KEY` returns the best matching sentences, not written answers. The Claude path is covered by mocked tests only.

## Working with Git

- Commit and push regularly so the team can share and recover its work.
- Before committing, use `git status` and `git diff` to review changes. Check for secrets, raw data and generated files.
- Commit the code, configuration, prompts, dependency lock files and instructions needed to reproduce the project. Do not rely on local-only settings.
- Coordinate changes with teammates and pull their work regularly. Use branches and pull requests if they help the team.
- If a secret is committed, tell the organizers and revoke or rotate it. Removing it in a later commit does not remove it from Git history.

## Optional design resources

Teams may use these resources for inspiration or create their own design. Using them is not required for the hackathon. If official brand assets are used, follow their applicable usage guidelines.

- [Flow library](https://flow-library.skoda-auto.com/) - a design and component reference.
- [Skoda company logos](https://www.skoda-storyboard.com/en/company-logo/) - official logo assets.
- [Skoda brand guidelines](https://www.slideshare.net/slideshow/brand_guidelines_of_the_company_skoda_-pdf/282813079) - a public copy of the guidelines, including the primary colors:
  - Emerald Green: `#0E3A2F`
  - Electric Green: `#78FAAE`

## Submission

The last commit before Friday 4 December 2026 at 10:30 counts. Make the repository public or give the organizers access as collaborators. Their GitHub usernames are shared on Slack.

Before submission, clone the repository into an empty folder and follow this README to set up and run the project. Provide the Slack files and local environment values as described above.
