# Leader on Duty — gamified onboarding for new leaders

> Prototype by Alex. In this repository run it with `make run-duty` (not `make run`, which starts Leader Hub) and validate content with `make check`.

A browser game where you are a new team leader in a fictional car plant. There are two kinds of quests. **Map tasks** pop up as markers on the plant map (meetings, incidents, requests and events): you choose which team members to send, travel takes time, and on arrival you make decisions based on company rules. **Email quests** arrive in the inbox: you answer a dilemma by choosing a reply, and nobody has to go anywhere. Each level is one shift of 5–15 minutes.

The dilemmas teach the new-leader onboarding materials: vacation planning, the summer shutdown, the summer team workshop, the manager's restart day, the pre-Christmas meeting, problems and conflicts, the team manual workshop, culture and Human Touch behaviours, the requirement profile and the leadership development path. A knowledge test checks the same material, so experienced leaders can skip the levels.

You learn by playing:

- **Who's who** — key contacts unlock only when *you* attend an event with them.
- **Handbook** — every decision unlocks a short rule card. Rules are grouped into 10 study modules with readable notes.
- **Map tasks and emails** — send people to markers on the map, and answer 📧 emails in the inbox before they expire. A wrong reply counts as a failed quest.
- **Dilemmas with consequences** — a good decision can open a 🎁 bonus activity (a map task or an email), a bad one can come back later as a ↪ follow-up.
- **Knowledge test** — a full test is always open; a shorter test unlocks with stars or XP. A failed test recommends study notes and opens the levels that practise the weak topics.
- **Delegation** — some events need you (⭐), most can be delegated. You cannot be everywhere.
- **The right people** — every team member has skills (0–5). Skills do not add up: a task that needs 🔧5 needs one person with 🔧5. Without the right people the task fails. You are a generalist (1 in every skill), so specialists matter.
- **No wasted people** — each task takes a range of people (for example 👥 1–2). You cannot send more than the maximum.
- **Clickable progress** — click a badge to see how to earn it (with a shortcut to the level or the test); click an XP, ★, Who's who or Handbook tile to jump there.
- **Onboarding goal** — instead of a long presentation, the journey screen shows an XP bar. Collect the goal (2 400 XP by default) across the levels to finish onboarding and earn the 🏁 Onboarded badge.
- **Limited resources** — time, staff energy, team trust, reputation and budget.
- **Progress** — XP, 3 stars per level, badges, and the next level unlocks after you earn a star.
- **Third star by quiz** — every level card shows a 🎓 quiz button so players know it exists. It stays locked until the level has 2 ★. Pass the short quiz about that level and you get the third star without replaying it.
- **Škoda Shop voucher** — collect all stars (3 in every level) and win a demo voucher for the Škoda Shop. The journey screen shows how many stars are missing. The code is generated per user and is not a real voucher.

Available in English and Czech. People, places and plant incidents are synthetic. The study modules are short summaries in our own words of the onboarding materials provided for the hackathon; rules without a module are fictional practice rules.

## Team & members

- Team: TODO
- Members: TODO

## Prerequisites

- Node.js 18 or newer (no npm packages needed — the project has zero dependencies).
- A modern browser (Chrome, Firefox, Edge, Safari).

## Setup

1. Create a repository from the template. The template link is shared on Slack.
2. Copy `.env.example` to `.env` and fill in the required values.
   ```sh
   cp .env.example .env
   ```
3. Download the provided files from Slack into `data/raw/`. Keep their names and contents unchanged.
4. Run `make setup`. It checks the Node.js version and creates `.env` from `.env.example` if it is missing.

Use synthetic or mock data only. Do not use real Skoda or personal data. Keep secrets in `.env`, never in Git. Document every required variable with a dummy value in `.env.example`.

## Run pipeline

```sh
make ingest
```

TODO: Explain the inputs and outputs. The pipeline generates `data/processed/`. Do not edit generated data by hand.

## Run app

```sh
make run
```

Or `npm start`. Then open the URL below.

- URL: http://localhost:8080 (change `PORT` in `.env`)
- Test logins (dummy values from `.env.example`, copied to `.env` by `make setup`):
  - Player: `leader` / `leader123`
  - Admin: `admin` / `changeme` — also opens the content admin at http://localhost:8080/admin.html
- Player progress is stored in the browser (localStorage) per username. Clear site data to start over.

### How to play

1. Pick a level on the journey path and read the briefing.
2. Click a marker on the map (or an item in the 🗺️ Map tasks tab).
3. Tick the team members to send. The checklist shows the people limit and, for every needed skill, who in your pick covers it. Missing skills mean the mission will fail. ⭐ means you must go yourself.
4. When the team arrives and a decision is needed, the marker flashes yellow with a "!" and the HUD shows "waiting for your call". The team starts working at once and the clock keeps running. You have the task's duration (at least 15 game minutes) to answer; the ring on the marker and the feed show the time left. Click the marker (or the feed item or the HUD button) to open the question; the game pauses while it is open. The answer changes the result and unlocks a handbook rule. If you miss the deadline you lose 15 XP and 5 trust, the result counts as a wrong call, and the team is released.
5. Finish missions before the timer ring runs out. Keyboard: `Space` pause, `1` `2` `3` speed.
6. Emails arrive in the 📧 Inbox tab; the HUD shows how many are unanswered. Open one, read it and pick a reply. The game pauses while it is open. A right reply gives XP and the task's reward at once; a wrong one counts as a failed quest. An email left unanswered until its timer runs out counts as missed. Answered emails stay in the inbox with the right reply marked.
7. Look for 🎁 bonus activities (opened by good decisions) and ↪ follow-ups (consequences of bad ones). The shift report shows how many bonuses you found and how many emails you answered well.

### Third star and the voucher

- The **Quiz for the 3rd ★** button is on every level card below 3 ★. Below 2 ★ it is locked (dashed outline) and a click explains how to open it. When your best result is 2 ★, the level card and the shift report offer the quiz: 5 questions picked at random from the level's own dilemmas and from the knowledge-test questions of the modules the level teaches. Pass with 80 % (`level` in `quiz.json`) to get the third star. You can retry with new questions, or replay the level instead.
- With 3 ★ in every level the 🎁 Škoda Shop voucher card on the journey screen shows a demo voucher (value and items in `reward.voucher` in `journey.json`).

### Knowledge test

- Open it from the 🎓 card on the journey screen. Pass mark: 80 % (`passPercent` in `quiz.json`).
- **Full test**: 2 random questions from each of the 10 study modules (20 questions).
- **Short test**: unlocks at 9 ★ or 2000 XP in total. Modules you practised in the levels get 1 question, the others 2.
- After the test you see the score by topic and your mistakes with explanations. If you fail, each weak topic offers its study notes and the levels that practise it, and those levels unlock. Passing earns the 🎓 Certified leader badge.

## Presentation

The 4-minute pitch with the demo video is in [`docs/presentation/`](../../docs/presentation/). Open `docs/presentation/index.html` in a browser to present. The speaker script, timings and backup plan are in [`docs/presentation/SCRIPT.md`](../../docs/presentation/SCRIPT.md). A PowerPoint copy (`leader-on-duty.pptx`) and a PDF are next to it.

## Check content

```sh
make check
```

Validates every level file (times, locations, skills, contacts, policies, topics, follow-up links, email senders, and that some team of the allowed size from the level can cover each task's skills), the onboarding goal and voucher in `journey.json`, the module links in `policies.json`, the questions in `quiz.json` and that every level has enough decisions for its quiz. Run it after editing content.

## Architecture

```
prototypes/leader-on-duty/content/          Game content (JSON, editable without code)
  journey.json           Level order, onboarding XP goal (xpGoal), ranks and the voucher reward
  levels/*.json          One file per level: time window, team, events, decisions
  locations.json         Plant map: buildings, roads, coordinates
  team.json              Skills, the leader and team members
  contacts.json          Key people you can meet
  policies.json          Handbook rules and topics; "module" links a rule to a study module
  modules.json           Study modules summarised from the onboarding materials
  quiz.json              Knowledge test and level quiz settings, questions
materials/               Original onboarding materials (local only, ignored by Git)
prototypes/leader-on-duty/server.js            Zero-dependency Node server: static files, /content, login and admin save API
prototypes/leader-on-duty/public/              Front end (plain HTML, CSS and ES modules, no build step)
  js/engine.js           Simulation: clock, travel, success chance, scoring (no DOM)
  js/map.js              SVG plant map, markers and staff tokens
  js/game-ui.js          In-level UI: HUD, map tasks and inbox, dispatch panel, emails, decisions, report
  js/main.js             Login, journey, voucher, Who's who, Handbook and test screens
  js/study.js            Study modules, knowledge test, level quiz, grading and recommendations
  js/admin.js            Content admin (edit JSON, add events, create and reorder levels)
prototypes/leader-on-duty/check-content.js Content validation used by `make check`
docs/presentation/       Pitch deck, demo video, speaker script and the optional tools that rebuild them
```

Data flow: the browser loads content from `/content/*.json`, runs the simulation locally and saves progress in localStorage. The admin view saves JSON back to `prototypes/leader-on-duty/content/` through `PUT /api/content/<file>` (admin token required).

### Adding a level

1. Sign in as admin and open `/admin.html`, or copy a file in `prototypes/leader-on-duty/content/levels/`.
2. Create a level, then edit its events. Each event has a time (`at`), a `location` from `locations.json`, needed skills (`needs.skills`, the level one person must have), a minimum number of people (`needs.people`) and an optional maximum (`needs.maxPeople`, default one more than the minimum), an optional `leader` (`required` or `preferred`), an optional `contact`, and an optional `decision` linked to a `policy`.
3. Email quests: use `"type": "email"` with `from` (a team member id, a contact id, or `{ "en", "cs" }` for an outside sender), the email as `text`, an optional `attachment` name, `expires` (minutes to reply) and a `decision` with the reply options. Emails have no `location`, `needs`, `leader` or `duration`. In the admin view use **+ Add email**.
4. Optional follow-ups: add them to the level's `followups` list. A follow-up has a `delay` in game minutes instead of `at`, and `"bonus": true` for a reward. Trigger it with `"next": "<id>"` on a decision option, or with `"next": { "success": "<id>", "failure": "<id>" }` on an event. A follow-up can also be an email.
5. Run `make check`. Each level needs at least 5 decisions for its quiz.

### Adding study material or test questions

1. Add or edit a module in `modules.json` (summary, key points, source file name).
2. Link handbook rules to it with `"module": "<id>"` in `policies.json`, and use those rules in level decisions.
3. Add questions to `quiz.json` with the same `module`. Each module needs at least 2 questions.
4. Run `make check`.

## Known limitations

- The data pipeline (`make ingest`) is not implemented yet; game content lives in `prototypes/leader-on-duty/content/`.
- Login is a demo: credentials come from `.env`, sessions are kept in memory and reset when the server restarts.
- Progress is stored only in the browser, not on the server.
- The admin view edits raw JSON with simple tools; there is no form editor or undo yet. Saving overwrites the file.
- The plant map, people and plant incidents are fictional and simplified for the demo. Study modules simplify the original materials; the materials themselves stay the source of truth.
- Test questions are fixed in `quiz.json` (random order and selection, no question bank generator).
- The AI assistant (`LLM_API_KEY`) is not connected yet.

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
