# Work plan – New Leader gamified onboarding journey

Source: the hackathon brief (3–4 Dec 2026). Submission: last commit before **Fri 4 Dec 10:30**.

## Goal

A working prototype of a gamified onboarding platform for new leaders (PC and mobile, Czech and English).
It turns the scattered Slack materials into one journey of levels, missions and steps.

## What we already have

- `pipelines/ingest.py` – extracts, tags and indexes `data/raw/` into `data/processed/documents.json`.
- `src/web/` – a static knowledge library that browses the processed index.
- `src/server.py` – a local Python server (standard library only).

## Architecture decisions

| Decision | Choice | Why |
|---|---|---|
| Stack | Python standard library server + vanilla JS | Already in the repo, no build step, easy to explain |
| Journey content | `config/journeys/*.json` (seed, in Git) | Configurable, no hard-coded content |
| Admin edits | `data/state/journeys/*.json` (local, ignored by Git) | Seed stays clean; edits override it |
| Progress | `data/state/progress/<user>.json` | No database needed for a prototype |
| Login | Users from `.env` (`APP_ADMIN_*`, `APP_DEMO_*`) | Reproducible dummy test login |
| AI assistant | Retrieval over `documents.json`; optional Claude answer when `LLM_API_KEY` is set | Works offline, better with a key |
| Media | Server streams only files listed in the index | Videos and audio play inside missions |

## Content model

A **journey** has **levels**. A level has **missions**. A mission has **steps**.
A step has a type: `article`, `video`, `audio`, `quiz`, `scenario`, `reflect`, `real_life`, `discovery`, `assistant`, `module`.
Every text field is bilingual: `{ "cs": "…", "en": "…" }`. Steps can link source files from `data/raw/` by file name.
See `config/journeys/README.md` for the full schema.

## Gamification

- XP for each step, bonus XP for a perfect quiz.
- The next level unlocks when the required missions of the current level are done.
- Badges (first mission, level done, perfect quiz, real-life action, streak).
- Daily streak and a small celebration after each mission.
- Personalisation: first-time vs experienced leader and priority topics change what is recommended or optional.

## Workstreams

| # | Workstream | Output | Status |
|---|---|---|---|
| A | Platform | Safe server (whitelist static files), login, JSON API, state storage | Planned |
| B | Content | Seed journey built from the provided materials, CS + EN | Planned |
| C | Player UX | Journey map, mission player, XP, badges, streak, language switch | Planned |
| D | Admin | Edit, add, move and replace missions and steps; create a new journey | Planned |
| E | AI assistant | Ask questions about the materials, answers with sources | Planned |
| F | Quality | Unit tests, security review, README, clean-clone dry run | Planned |
| G | Pitch | Demo script and slides | Planned |

## Milestones

1. **Day 1 evening** – API, seed journey and journey map work end to end.
2. **Day 1 night** – Mission player with all step types, XP, badges, admin editor.
3. **Day 2 morning** – AI assistant, polish, mobile check, README, clean-clone test.
4. **10:30** – Final commit. Then pitch preparation.

## Demo script (5 minutes)

1. Problem: scattered information, slow start.
2. Log in as the demo leader, choose "first-time leader" and priorities.
3. Play a mission: video → quiz → real-life action → reflection. Show XP and a badge.
4. Ask the assistant a question; it answers with links to sources.
5. Switch to Czech.
6. Log in as admin, move a mission and add a step. Show it live.
7. Impact: measurable completion, time and feedback.
