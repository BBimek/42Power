# Leader Hub – gamified onboarding journey for new leaders

A prototype for the hackathon "New Leader gamified onboarding journey" (3–4 Dec 2026).
New leaders follow one journey of **levels → missions → steps** instead of searching scattered systems.
Steps mix articles, videos, podcasts, learning modules, quizzes, decision scenarios, reflections,
real-life actions, discovery tasks and questions to the knowledge library. The app is in **Czech and English** and works on PC and mobile.

## Team & members

- Team: 42Power
- Members: TODO

## Features

- **Your first 90 days:** the journey is a timeline guide in five phases (Week 1, Days 8–30, Days 31–60, Days 61–90, Day 90) plus "When it comes up" for processes and yearly events (hiring, vacation, budget, company holiday, team workshops), which is always open. The phases follow the obstacles new leaders most often hit in their first 90 days (unclear expectations, leading former peers, not letting go of the work, putting off feedback, overload); days 31–60 cover delegating, early feedback, the first tension and protecting your time. The first time you open it, it asks about your experience and focus topics. Each mission is a short quiz with explanations, a real situation to decide and a checklist for the week. XP, ranks, badges, daily streak and celebrations stay; the next phase unlocks when the required missions are done.
- **Personalisation:** first-time vs experienced leader (a mission can be limited to one group with `audience`) and up to 3 priority topics, which are marked "For you".
- **Mixed content:** videos and audio from `data/raw/` play inside missions; slides, PDFs and documents open from mission steps.
- **Ask the library (`#/library/ask`, RAG):** a tab of the knowledge library (the old `#/assistant` address opens it). It splits all materials into chunks, finds the best ones with hybrid search (BM25 word stems + character n-grams, Czech and English) and answers with numbered citations [1] that link to the sources. It keeps the conversation history. With `LLM_API_KEY` Claude writes search queries and a short written answer from the retrieved chunks only; without a key it answers with the best matching sentences.
- **Admin view:** edit, add, move, remove and replace levels, missions and steps; create a new journey; see progress and mission ratings.
- **Measurable:** completion, timestamps, XP and 1–5 star feedback per mission are shown in the admin view.
- **Knowledge library (`#/library`):** browse and filter all processed materials. With `LLM_API_KEY`, documents can be processed by AI (see Run pipeline). Click anywhere on a card to see its details (a direct link is `#/library/<id>`; old `library.html` links redirect here). PDFs, video, audio, images and text open in a new browser tab; Word, PowerPoint and Excel files download with their original name (`/media/<id>?download=1` always downloads). Every file gets a clean title, a summary and readable text (no timestamps, slide numbers or OCR noise).
- **Daily Four (`#/daily`):** one shared puzzle a day, first on the Games page. Sixteen tiles hide four groups of four (lean, standards such as ISO 45001 or TISAX, Škoda history, who to call, leadership models, IT security, problem solving, hard conversations, shopfloor terms, company processes). Pick four tiles and submit; "one away" tells you when three are right, and four mistakes end the day. Every group explains why it belongs together and can open the library with a search. When you finish you see your time and streak, can copy an emoji result grid for the team chat and see today's leaderboard of everyone who finished (solved first, then fewer mistakes, then faster). Everyone gets the same puzzle each day (server date; puzzles rotate in file order from 1 January 2026). Guesses are checked on the server, so the answers are not in the page. Content: `config/daily/` (see `config/daily/README.md`).
- **Leaders (`#/leaders`, admin only):** an overview of every leader: journey progress, XP, last active day, challenge stars and Daily Four streak. Open a leader to see each mission's status, their challenges and recent puzzles, and to personalise their journey: assign a journey, set first-time or experienced leader and up to five focus topics (missions on these are marked "For you"). The admin also creates leader accounts (username and starting password) and can set a new password. New journey questions are added in Content admin, linked from the page.
- **Open challenges (`#/challenges`):** short problems from a leader's week (3–5 minutes each), shown first on the Games page. Colleagues describe a situation in chat bubbles; you get an objective and the criteria you will be judged on. There is no single right path: open the real Knowledge library and My people (also the company directory), press 📌 Pin on documents and people that help (a case file of up to 6 items; while you collect, a dock leads back to the challenge), pick up to 4 moves and, if you like, write your plan in your own words. The verdict scores each criterion, explains what good looks like and links the documents and people to read or call. "Must" criteria (safety, company rules, honest promises) fail the plan when missed, and some tempting moves break them. Without an AI key the rules judge the moves and the case file; with `LLM_API_KEY` set, Claude also reads your own words and can credit good ideas that are not in the moves (a move that breaks a rule still fails). Each solved challenge unlocks the next one and adds a part to your car in the garage. Fifteen challenges, chosen from research on what leaders struggle with most (the Center for Creative Leadership's 12 common challenges of first-time managers, Gallup, everyday production-supervisor situations, and the conversations managers dread most according to CMI and SHRM): *From colleague to boss*, *Two calls at 5:45*, *The argument at station 3*, *The same mistake again*, *Your first Monday*, *The unhappy employee*, *Shutdown in three weeks*, *"I'm not OK"* (mental health), *The smell at 6:05* (alcohol at work), *"Just don't tell anyone"* (a harassment complaint), *"Why does he earn more?"* (pay), *The last day of probation* (letting someone go), *"Are they cutting the night shift?"* (rumours), *The conversation nobody wants* (body odour) and *It was your mistake*. Each shows why it matters with a link to its source. The page has three numbered steps (the situation, investigate, decide), and hints open the library with a search typed in. Content: `config/challenges/` (see `config/challenges/README.md`).
- **Drive through time (`#/drive`):** a side-scrolling drive through 130 years of Škoda history, from the Slavia bicycle (1895) to the electric Enyaq and Elroq. Hold → / Gas to drive and ← / Brake to slow down; every event you pass goes into a logbook (a headline plus a few sentences), yellow safety zones reward slowing down, and each of the 11 eras ends with a question in a popup, with an explanation, a takeaway for leaders and links to read more. Each question is a milestone saved on the server for your account; the start screen shows your milestones and lets you continue from the first era you have not earned yet. Only full drives from 1895 count for the best score. The occupation years are a sober stage without a points race. Works with a keyboard or the on-screen pedals on a phone. Content: `config/game/history.json`.
- **Leader on Duty (`#/duty`, by Alex and Denis), the main feature:** first in the menu and the page you land on after login. Run shifts on a plant map. Send team members with the right skills to incidents, meetings and requests, answer email quests, and make decisions by company rules; good and bad calls come back as bonus activities or follow-ups. Minor conflicts are quick calls like any other task. **Major conflicts** (🔥, from level 2) merge in the open challenges: only you can go, and when you arrive the shift pauses and the challenge case opens (who said what, the goal, pick up to four moves). Its stars decide the outcome: 2–3 ★ settle it and raise trust, 0–1 ★ cost trust and the conflict comes back once later in the shift. The stars are also saved in Open challenges, and a case used in a shift opens even if it is still locked on the Challenges page. Six levels with three stars each, a knowledge test that lets experienced leaders skip levels, a quiz for the third star, Who's who and a handbook. It uses the Leader Hub login and language, and progress is saved on the server for your account. The game runs directly in the Leader Hub page (no frame) and uses the Škoda look of the hub (`web/css/duty.css`); the old `/web/duty/` address opens `#/duty`. Best on a computer: on narrow screens the map scrolls sideways. Content: `config/duty/` (check it with `make check`, Node.js 18+); admins can edit it at `/web/duty/admin.html`.
- **Škoda Training Academy (`#/academy`, by johtadro), hidden for now:** it is not on the Games page, but the code is kept and `#/academy` still opens it. Drive a car around a 2D campus to 100 checkpoints in 10 chapters. At each stop you make a leadership decision; wrong spending, low health or low team wellbeing gives a warning and a Crash Exam. The AI coach ("✨ AI coach", exam questions and chapter debriefs) uses Claude through Leader Hub when `LLM_API_KEY` is set, and a built-in rule-based coach otherwise. It uses the Leader Hub login and language (English and Czech), and progress is saved on the server for your account. Best on a computer (W A S D to drive). Game: `web/academy/`.
- **My people (`#/people`):** your manager, your team and key contacts with their room, topics to ask them about, phone and email links, and whether they are at work now (from their working hours, Prague time). Mark who you have met and when you had a 1:1. Your private note shows on the card, you can change the "ask about" topics to your own, mark a 1:1 as done, and add more people from a synthetic company directory ("Add people", `config/game/directory.json`). The cast and contact details are synthetic (`example.com`, `+420 555 …`) and adapted from Alex's Leader on Duty prototype.
- **Uploads:** logged-in users can upload their own files ("Upload files" in the library, max 50 MB). They are saved to `data/uploads/`, indexed by the same pipeline and sorted into topics: the topic chosen on upload, else the keyword rules, else Claude when `LLM_API_KEY` is set. Owners and admins can delete uploads.

## Prerequisites

- Linux, macOS or WSL (Ubuntu) with `make`, `bash` and Python 3.10+.
- Only for images and recordings in the library: FFmpeg and Tesseract (with `eng` and `ces`). `make setup-full` installs them on Debian/Ubuntu/WSL with `sudo apt-get`.
- The app itself only needs Python 3.10+ (standard library). The optional AI answers need the `anthropic` package (installed by `make setup`).
- Or only Docker: see "Run with Docker" below.

## Setup

1. Clone the repository.
2. Copy `.env.example` to `.env` and change the values if needed. Without `.env` the app falls back to the dummy values in `.env.example`.
   ```sh
   cp .env.example .env
   ```
3. Download the provided files from Slack into `data/raw/`. Keep their names and contents unchanged. They are not in Git, so a fresh clone has an empty `data/raw/`: `make ingest` then stops with a note and the library stays empty, but the app still runs.
4. Install dependencies:
   ```sh
   make setup
   ```
   This is the light setup (about 180 MB, no `sudo`): the app and the readers for Word, PowerPoint, PDF and Excel files. Only whoever needs the images and recordings in the library runs the full setup as well (about 1 GB more: speech-to-text, OCR, FFmpeg and Tesseract):
   ```sh
   make setup-full
   ```

Use synthetic or mock data only. Keep secrets in `.env`, never in Git.

## Run pipeline

```sh
make ingest
```

Reads every file in `data/raw/` and `data/uploads/` (documents, slides, PDFs, and after `make setup-full` also images with OCR, audio and video with speech-to-text),
detects language and topics, and writes the index to `data/processed/` (`documents.json`, `filters.json`, `manifest.json`).
Unchanged files are reused, so later runs are fast. Do not edit generated data by hand. Details: `docs/ingestion.md`.
With the light setup, images, audio and video are skipped: `make ingest` says how many at the end, and the rest of the library works. After `make setup-full`, the next `make ingest` reads them (skipped files are always tried again).

There are two ways to process documents:

- **Python only (no `LLM_API_KEY`):** text extraction, keyword topics, a title from the file name and the first sentences as summary.
- **Python + AI (with `LLM_API_KEY`):** `make ingest` also sends every new or changed file to Claude once. Claude returns a clean title and summary in Czech and English, topics, questions the document answers and, for speech transcripts and scanned images, a corrected text. Images and image-only slides are sent as pictures, so they get content too. Older documents stay "Python" until you upgrade them:

```sh
make ingest-ai
```

`make ingest-ai` processes every document that is still done by Python (or by an older AI prompt), one at a time. Admins can do the same in the app: "Improve with AI" in a document's details, or "Improve all with AI" above the library. Each document records how it was processed (`ingest_method`: `ai` or `python`, plus the model and prompt version); the library shows a "✦ AI" mark and has a "Processed by" filter. AI results are cached per file in `data/state/ai-ingest/` (not committed), so a later run without a key keeps them and a changed file is processed again. If a call fails, the Python result stays.

## Run app

```sh
make run
```

- URL: http://127.0.0.1:8000/web/ (library: http://127.0.0.1:8000/web/#/library). `make run` opens it in your browser (from WSL: the Windows browser); skip that with `make run WEB_OPEN=0`.
- Run the commands in this order: `make setup`, `make ingest`, `make run`. `make run` stops with a message when `.venv` (from `make setup`) is missing. Without `data/processed/` (from `make ingest`) it starts anyway with a note: the journey, games, people and admin work, only the library and the assistant have no documents.
- Use another port: `make run WEB_PORT=8080`
- Start the app with the `.venv` Python (`make run`). Another Python can serve pages, but uploaded PDFs, Office files, images and audio then fail with "package is not installed". On Windows, run it through WSL; the Claude preview config `leader-hub-wsl` does this.
- A file whose extraction failed is tried again on the next ingest or upload.

### Run with Docker (instead of setup and run)

Needs only Docker (Docker Desktop on Windows and Mac), no Python, `.venv` or WSL.

```sh
cp .env.example .env        # once; change the passwords
make docker-run             # or: docker compose up --build
```

- Open http://localhost:8000/web/ and log in with the test login below. Stop with Ctrl+C, or `make docker-stop` (`docker compose down`).
- `.env` must exist; it is mounted read-only and never copied into the image. The port is open on this computer only.
- `data/` and `config/` are mounted from the repository, so progress, accounts, the ingested library and admin edits stay on your computer, as with `make run`.
- The image has the web app and the PDF and Office readers, but not the OCR and audio tools. For scans, images and recordings, run `make setup-full` and `make ingest` on your computer; the container then uses the result in `data/processed/`.
- Linux: `make docker-run` writes files as your own user. With plain `docker compose up` it uses user 1000; set `LEADERHUB_UID` and `LEADERHUB_GID` if yours differ.

### Test login

Dummy accounts come from `.env` (or `.env.example` when `.env` is missing):

| Role | Username | Password | Variables |
|---|---|---|---|
| Leader (plays the journey) | `leader` | `leader123` | `APP_DEMO_USER`, `APP_DEMO_PASSWORD` |
| Admin (edits content, sees stats) | `admin` | `changeme` | `APP_ADMIN_USER`, `APP_ADMIN_PASSWORD` |

The admin can add more leader accounts on the Leaders page. Their passwords are stored only as a salted PBKDF2 hash in `data/state/accounts.json`. For a demo, create for example `jana` / `jana-demo-1` there.

Progress and admin edits are stored in `data/state/` (ignored by Git). Delete that folder to start fresh.

## Tests

```sh
make test
```

Runs the ingestion tests, the journey tests (game rules, storage, API security, media streaming) and the library tests (text cleaning, retrieval, assistant, uploads API), the AI processing tests (`tests/test_enrich.py`, Claude mocked: cache, tracking, upgrades, admin API) the My people tests (`tests/test_people.py`: notes, topics, contacts, Drive through time, people API) the open challenges tests (`tests/test_challenges.py`: content, judging, unlocking, API) the Daily Four tests (`tests/test_daily.py`: content, rotation, guesses, streaks, leaderboard, API) and the Leaders tests (`tests/test_leaders.py`: accounts, password hashing, admin-only access, personalising a journey).

## Architecture

```text
data/raw/ + data/uploads/ ──make ingest (pipelines/ingest.py, textclean.py, enrich.py)──┐
                         ──► data/processed/documents.json ─┐
config/journeys/*.json (seed journey) ─────────────────────┤
config/categories.json (topics) ───────────────────────────┤
config/game/ (people, directory, company compass, history) ┤
config/duty/ (Leader on Duty levels, team, rules, quiz) ───┤
config/challenges/ (open challenges) ──────────────────────┤
config/daily/ (Daily Four puzzles) ────────────────────────┤
                                                           ▼
                         src/leaderhub (Python standard library server)
                         ├─ server.py     JSON API, login, static files, media streaming
                         ├─ game.py       XP, unlocking, badges, streaks, validation
                         ├─ store.py      journeys, progress and players (data/state/), document index
                         ├─ people.py     My people, company directory, Drive through time
                         ├─ duty.py       Leader on Duty content files and progress
                         ├─ challenges.py Open challenges: judging, unlocking, garage
                         ├─ daily.py      Daily Four: puzzle of the day, guesses, streaks, leaderboard
                         ├─ accounts.py   leader accounts made by the admin (hashed passwords), assigned journeys
                         ├─ academy.py    Training Academy progress and AI coach (Claude)
                         ├─ rag.py        chunking + hybrid retrieval (BM25 + n-grams, RRF)
                         ├─ assistant.py  RAG answers with citations, optional Claude
                         ├─ uploads.py    library uploads, background indexing
                         ├─ ai_jobs.py    redo documents with AI one by one (admins)
                         └─ paths.py      imports the pipeline for the server
                                                           ▼
                         web/ (vanilla JS, no build step)
                         ├─ index.html + js/journey.js   journey map, mission player, admin, Ask the library
                         ├─ js/library.js + css/library.css knowledge library (#/library, markup in index.html)
                         ├─ js/play.js + css/play.css     My people and the Games page
                         ├─ js/drive.js                   Drive through time
                         ├─ js/challenges.js + css/challenges.css Open challenges, case file and garage
                         ├─ js/daily.js + css/daily.css   Daily Four puzzle and leaderboard
                         ├─ js/leaders.js + css/leaders.css Leaders overview for the admin
                         ├─ js/duty-view.js + css/duty.css Leader on Duty in the hub page (game code in duty/js)
                         ├─ js/academy-view.js            the frame for Škoda Training Academy (hidden for now)
                         ├─ duty/                         Leader on Duty game (ES modules) and its content admin page
                         ├─ academy/                      Škoda Training Academy game (HTML, CSS, one script)
                         ├─ js/shell.js                  mobile navigation drawer
                         └─ css/brand.css                Škoda design tokens and shared components
                            css/journey.css, library.css page-specific styles

prototypes/<id>/prototype.json ──► GET /api/prototypes (not linked in the app any more)
```

- The seed journey is in `config/journeys/new-leader.json`. The schema is in `config/journeys/README.md`.
- Admin edits are saved to `data/state/journeys/<id>.json` and override the seed. "Reset to seed" removes the override.
- The server only serves `web/`, the three processed JSON files and media files that are listed in the index.
- On `127.0.0.1` the server only accepts `localhost`/`127.0.0.1` Host headers. To listen on another address (for example to show the app on a phone), create `.env` with your own passwords first; the server refuses to start with the `.env.example` passwords.
- Library API: `GET /api/library/uploads` (jobs and status), `POST /api/library/uploads?name=<file>&topic=<id>` (body: the file as `application/octet-stream`), `DELETE /api/library/uploads/<doc_id>`. `documents.json` records have a `text` field with the cleaned full text and `ingest_method` (`ai` or `python`). Admins: `GET /api/library/ai` (counts by method, job progress), `POST /api/library/ai` (`{ids: [...]}`, or `{}` for every document not yet done by the current AI prompt), `POST /api/library/ai/stop`.
- Game API: `GET /api/people`, `PUT /api/people/<id>` (`{note, status, topics}`; `topics: null` resets them), `GET /api/directory`, `POST /api/people` (`{id}` from the directory), `DELETE /api/people/<id>` (added people only), `GET /api/history` (drive game content without answers, plus your milestones), `POST /api/history/answer` (`{era, choice}`; checked on the server), `POST /api/history/finish` (`{score, right, time, full}`). Quiz answers are not sent to the browser.
- Major conflicts: a level event with `"type": "conflict"`, `"challenge": "<challenge id>"` and `"leader": "required"` (see `config/duty/README.md`). `GET /api/challenges/<id>` and its submit also allow challenges that a level uses this way.
- Leader on Duty API: `GET /api/duty/content/<file>` (`journey.json`, `levels/<id>.json`, …), `PUT /api/duty/content/<file>` (admins), `GET`/`PUT /api/duty/progress` (the game's progress object; the server keeps known fields only and caps values), `GET /api/duty/summary` (XP, stars and levels played for the Games tile). The game simulation runs in the browser, inside the Leader Hub page; `/web/duty/` redirects to `#/duty`.
- Daily Four API: `GET /api/daily` (today's tiles without their groups, the groups found so far, mistakes; opening it starts your clock), `POST /api/daily/guess` (`{tiles: [4 tile ids]}`; returns `result` `correct`, `one_away`, `wrong` or `repeat` and the new state), `GET /api/daily/summary` (for the Games page, does not start the clock) and `GET /api/daily/leaderboard` (everyone who finished today). Results are saved per date in `data/state/players/<user>.json`.
- Leaders API (admins): `GET /api/admin/leaders` (a report per leader and the journeys), `POST /api/admin/leaders` (`{user, name, password}`; 422 when the name is taken or the password is shorter than 8 characters), `GET /api/admin/leaders/<id>` (with missions, challenges and puzzles), `PUT /api/admin/leaders/<id>` (`{name?, journey?, experience?, priorities?}`; `journey: ""` goes back to the default), `POST /api/admin/leaders/<id>/password` (`{password}`, accounts made here only). `GET /api/session` returns the leader's assigned `journey`.
- Open challenges API: `GET /api/challenges` (list, stars, garage parts, `mode` `ai` or `rules`), `GET /api/challenges/<id>` (the challenge without answers; 403 until the previous one has been tried), `POST /api/challenges/<id>/submit` (`{pins: [{kind: doc|person, id}], actions, plan, seconds, language}`; returns the verdict and saves the best stars in `data/state/players/<user>.json`). The case file is kept in the browser until you submit.
- Training Academy API: `GET`/`PUT /api/academy/progress` (the game's saves, `{campus, field}`, max 200 KB), `GET /api/academy/summary` (chapters and tasks done for the Games tile), `POST /api/academy/coach` (`{prompt, kind}` with `kind` `text` or `exam`; returns `{content}`, 503 without `LLM_API_KEY`, one call every 2 seconds per user, shared with the assistant). The system prompt is fixed on the server. `/web/academy/` may be framed by Leader Hub itself only.
- People are stored as JSON. The cast (names, roles, rooms, working hours, dummy phone and email, topics) is in `config/game/people.json`. What each user has done (met status, private notes, own topics, added contacts, Drive through time milestones) is in `data/state/players/<user>.json`, which is not committed. The schema is in `config/game/README.md`.
- Quiz answers are not sent to leaders; the server returns the feedback after each answer. The assistant accepts one question every 2 seconds per user.
- Work plan and demo script: `docs/PLAN.md`. Design contract and rendered evidence: `docs/design/`.

## Other team prototypes

Leader Hub (`make run`) is the main app. Leader on Duty and Škoda Training Academy (hidden for now) are now part of it (see above). Teammates' other prototypes are kept in `prototypes/`, one folder each. They are no longer linked from the Leader Hub sidebar, but Leader Hub still serves them:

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
- The assistant without `LLM_API_KEY` returns the best matching sentences, not written answers. The Claude paths (answers and AI processing of documents) are covered by mocked tests only.
- AI processing sends document text and pictures to the Anthropic API. Use it only with material you may send there (synthetic data in this project). The first `make ingest-ai` over all files takes a few minutes.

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
