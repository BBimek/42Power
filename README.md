# Leader Hub – onboarding for new leaders

A hackathon prototype by team 42Power. New team leaders learn the job by playing, find answers in the company materials and keep track of the people they need. In Czech and English, on a computer or a phone.

## What's inside

- **Leader on Duty** (`#/duty`, the start page): a shift game on a plant map. Send people with the right skills to incidents, answer emails, settle conflicts and make calls by company rules. Six levels with stars and XP, and a knowledge test that lets experienced leaders skip ahead. Content and details: [config/duty/](config/duty/README.md).
- **Knowledge library** (`#/library`): all onboarding materials in one place, filtered by topic, language and type. *Ask the library* answers questions with links to the sources (written answers by Claude when `LLM_API_KEY` is set). Leaders can upload their own files.
- **My people** (`#/people`): your manager, your team and key contacts, with their room, what to ask them about and whether they are at work now. Mark who you have met, keep private notes and add people from the company directory.

The app also has a learning journey, more games and admin pages; their content is in `config/`.

The app is in `src/`: the Python server in `src/leaderhub/`, the pages and games in `src/web/`. The ingestion pipeline is in `pipelines/`.

## Setup

Needs Linux, macOS or WSL (Ubuntu) with `make` and Python 3.10+. Or only Docker (see below).

1. Clone the repository and create `.env` (change the passwords):
   ```sh
   cp .env.example .env
   ```
2. Download the files from Slack into `data/raw/`, unchanged. They are not in Git. Without them the library is empty, but everything else works.
3. Install the dependencies:
   ```sh
   make setup         # light, about 180 MB: the app and the readers for Word, PowerPoint, PDF and Excel
   make setup-full    # optional, about 1 GB more: speech-to-text and OCR for images, audio and video
   ```

## Run

```sh
make ingest   # builds the library from data/raw/ into data/processed/
make run      # starts the app at http://127.0.0.1:8000/web/
```

- With the light setup, `make ingest` skips images, audio and video and says how many; after `make setup-full` the next `make ingest` reads them.
- With `LLM_API_KEY` in `.env`, Claude also writes titles, summaries and topics; `make ingest-ai` does this for documents done before.
- Another port: `make run WEB_PORT=8080`. On Windows, use WSL.
- Pipeline details: [docs/ingestion.md](docs/ingestion.md).

### Run with Docker

```sh
cp .env.example .env
docker compose up --build    # or: make docker-run
```

Open http://localhost:8000/web/ and stop with Ctrl+C. `data/` and `config/` stay in the repository. The image has no speech-to-text or OCR: for images and recordings, run `make setup-full` and `make ingest` on your computer first.

## Test login

Dummy accounts from `.env` (or `.env.example` when `.env` is missing):

| Role | Username | Password |
|---|---|---|
| Leader | `leader` | `leader123` |
| Admin (edits content, sees all leaders) | `admin` | `changeme` |

The admin can add more leader accounts on the Leaders page. Progress is saved in `data/state/` (not in Git); delete it to start fresh.

## Tests

```sh
make test    # Python tests
make check   # Leader on Duty content (Node.js 18+)
```

Use synthetic data only and keep secrets in `.env`, never in Git.
