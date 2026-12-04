# Leader on Duty — gamified onboarding for new leaders

> By Alex (with Denis). Part of Leader Hub: open **Games → Leader on Duty** (`#/duty`). This folder holds the game content; the game code is in `web/duty/`.

A browser game where you are a new team leader in a fictional car plant. There are two kinds of quests. **Map tasks** pop up as markers on the plant map (meetings, incidents, requests and events): you choose which team members to send, travel takes time, and on arrival you make decisions based on company rules. **Email quests** arrive in the inbox: you answer a dilemma by choosing a reply, and nobody has to go anywhere. Each level is one shift of 5–15 minutes.

The dilemmas teach the new-leader onboarding materials: vacation planning, the summer shutdown, the summer team workshop, the manager's restart day, the pre-Christmas meeting, problems and conflicts, the team manual workshop, culture and Human Touch behaviours, the requirement profile and the leadership development path. A knowledge test checks the same material, so experienced leaders can skip the levels.

You learn by playing:

- **Who's who** — key contacts unlock only when *you* attend an event with them.
- **Handbook** — every decision unlocks a short rule card. Rules are grouped into 10 study modules with readable notes.
- **Map tasks and emails** — send people to markers on the map, and answer 📧 emails in the inbox before they expire. A wrong reply counts as a failed quest.
- **Dilemmas with consequences** — a good decision can open a 🎁 bonus activity (a map task or an email), a bad one can come back later as a ↪ follow-up.
- **Knowledge test** — a full test is always open; a shorter test unlocks with stars or XP. A failed test recommends study notes and opens the levels that practise the weak topics.
- **Minor and major conflicts** — minor conflicts are normal tasks with one call. A 🔥 major conflict opens a case from the open challenges (`config/challenges/`) when you arrive: the shift pauses, you pick up to four moves, and the stars decide the result (2–3 ★ settled, 0–1 ★ costs trust and the conflict comes back once, 30 game minutes later). In a level file: `"type": "conflict", "challenge": "<challenge id>", "leader": "required"` and no `decision`; `make check` validates the id.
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

## Running it

- Start Leader Hub with `make run` and log in (test accounts: see the main README). There is no separate game login or server.
- Open **Games → Leader on Duty**. The game follows the Leader Hub language switch (English and Czech).
- Progress (stars, XP, badges, tests, voucher) is saved on the Leader Hub server for your account (`data/state/players/<user>.json`, under `duty`).
- Admins see an **Admin** button in the game that opens the content editor at `/web/duty/admin.html`. Saving writes the JSON file in `config/duty/`.

## How to play

1. Pick a level on the journey path and read the briefing.
2. Click a marker on the map (or an item in the 🗺️ Map tasks tab).
3. Tick the team members to send. The checklist shows the people limit and, for every needed skill, who in your pick covers it. Missing skills mean the mission will fail. ⭐ means you must go yourself.
4. When the team arrives and a decision is needed, the marker flashes yellow with a "!" and the HUD shows "waiting for your call". The team starts working at once and the clock keeps running. You have the task's duration (at least 15 game minutes) to answer; the ring on the marker and the feed show the time left. Click the marker (or the feed item or the HUD button) to open the question; the game pauses while it is open. The answer changes the result and unlocks a handbook rule. If you miss the deadline you lose 15 XP and 5 trust, the result counts as a wrong call, and the team is released.
5. Finish missions before the timer ring runs out. Keyboard: `Space` pause, `1` `2` `3` speed.
6. Emails arrive in the 📧 Inbox tab; the HUD shows how many are unanswered. Open one, read it and pick a reply. The game pauses while it is open. A right reply gives XP and the task's reward at once; a wrong one counts as a failed quest. An email left unanswered until its timer runs out counts as missed. Answered emails stay in the inbox with the right reply marked.
7. Look for 🎁 bonus activities (opened by good decisions) and ↪ follow-ups (consequences of bad ones). The shift report shows how many bonuses you found and how many emails you answered well.

## Third star and the voucher

- The **Quiz for the 3rd ★** button is on every level card below 3 ★. Below 2 ★ it is locked (dashed outline) and a click explains how to open it. When your best result is 2 ★, the level card and the shift report offer the quiz: 5 questions picked at random from the level's own dilemmas and from the knowledge-test questions of the modules the level teaches. Pass with 80 % (`level` in `quiz.json`) to get the third star. You can retry with new questions, or replay the level instead.
- With 3 ★ in every level the 🎁 Škoda Shop voucher card on the journey screen shows a demo voucher (value and items in `reward.voucher` in `journey.json`).

## Knowledge test

- Open it from the 🎓 card on the journey screen. Pass mark: 80 % (`passPercent` in `quiz.json`).
- **Full test**: 2 random questions from each of the 10 study modules (20 questions).
- **Short test**: unlocks at 9 ★ or 2000 XP in total. Modules you practised in the levels get 1 question, the others 2.
- After the test you see the score by topic and your mistakes with explanations. If you fail, each weak topic offers its study notes and the levels that practise it, and those levels unlock. Passing earns the 🎓 Certified leader badge.

## Check content

```sh
make check
```

Needs Node.js 18+ (`node scripts/check-duty-content.mjs`).

Validates every level file (times, locations, skills, contacts, policies, topics, follow-up links, email senders, and that some team of the allowed size from the level can cover each task's skills), the onboarding goal and voucher in `journey.json`, the module links in `policies.json`, the questions in `quiz.json` and that every level has enough decisions for its quiz. Run it after editing content.

## Architecture

```
config/duty/             Game content (JSON, editable without code)
  journey.json           Level order, onboarding XP goal (xpGoal), ranks and the voucher reward
  levels/*.json          One file per level: time window, team, events, decisions
  locations.json         Plant map: buildings, roads, coordinates
  team.json              Skills, the leader and team members
  contacts.json          Key people you can meet
  policies.json          Handbook rules and topics; "module" links a rule to a study module
  modules.json           Study modules summarised from the onboarding materials
  quiz.json              Knowledge test and level quiz settings, questions
web/duty/                Front end (ES modules, no build step), put into the Leader Hub page on #/duty
  js/data.js             Content, the Leader Hub session and saving progress through the Leader Hub API
  js/engine.js           Simulation: clock, travel, success chance, scoring (no DOM)
  js/map.js              SVG plant map, markers and staff tokens
  js/game-ui.js          In-level UI: HUD, map tasks and inbox, dispatch panel, emails, decisions, report
  js/main.js             Journey, voucher, Who's who, Handbook and test screens; mount()/unmount() for Leader Hub
  js/markup.js           The game's screens (HTML) that main.js puts into the page
  js/study.js            Study modules, knowledge test, level quiz, grading and recommendations
  js/admin.js            Content admin (edit JSON, add events, create and reorder levels)
src/leaderhub/duty.py    Content files and progress on the Leader Hub server
web/js/duty-view.js      The #/duty view in Leader Hub and the Games tile summary
web/css/duty.css         The game's styles in the Leader Hub (Škoda) look, scoped to .duty-app
scripts/check-duty-content.mjs  Content validation used by `make check`
docs/presentation/       Pitch deck, demo video, speaker script and the optional tools that rebuild them
```

Data flow: the game loads content from `GET /api/duty/content/<file>`, runs the simulation in the browser and saves progress with `PUT /api/duty/progress`. The server keeps only the known progress fields and caps the values. Admin edits go through `PUT /api/duty/content/<file>`.

## Adding a level

1. Log in to Leader Hub as admin and open `/web/duty/admin.html` (the **Admin** button in the game), or copy a file in `config/duty/levels/`.
2. Create a level, then edit its events. Each event has a time (`at`), a `location` from `locations.json`, needed skills (`needs.skills`, the level one person must have), a minimum number of people (`needs.people`) and an optional maximum (`needs.maxPeople`, default one more than the minimum), an optional `leader` (`required` or `preferred`), an optional `contact`, and an optional `decision` linked to a `policy`.
3. Email quests: use `"type": "email"` with `from` (a team member id, a contact id, or `{ "en", "cs" }` for an outside sender), the email as `text`, an optional `attachment` name, `expires` (minutes to reply) and a `decision` with the reply options. Emails have no `location`, `needs`, `leader` or `duration`. In the admin view use **+ Add email**.
4. Optional follow-ups: add them to the level's `followups` list. A follow-up has a `delay` in game minutes instead of `at`, and `"bonus": true` for a reward. Trigger it with `"next": "<id>"` on a decision option, or with `"next": { "success": "<id>", "failure": "<id>" }` on an event. A follow-up can also be an email.
5. Run `make check`. Each level needs at least 5 decisions for its quiz.

## Adding study material or test questions

1. Add or edit a module in `modules.json` (summary, key points, source file name).
2. Link handbook rules to it with `"module": "<id>"` in `policies.json`, and use those rules in level decisions.
3. Add questions to `quiz.json` with the same `module`. Each module needs at least 2 questions.
4. Run `make check`.

## Presentation

The 4-minute pitch with the demo video is in [`docs/presentation/`](../../docs/presentation/). Open `docs/presentation/index.html` in a browser to present. The speaker script, timings and backup plan are in [`docs/presentation/SCRIPT.md`](../../docs/presentation/SCRIPT.md). A PowerPoint copy (`leader-on-duty.pptx`) and a PDF are next to it.

## Known limitations

- The simulation runs in the browser, so the server trusts the reported stars and XP (within limits).
- Leader on Duty XP is shown on its Games tile; it is not added to the Leader Hub XP and ranks, which use a smaller scale.
- The admin view edits raw JSON with simple tools; there is no form editor or undo yet. Saving overwrites the file.
- The plant map, people and plant incidents are fictional and simplified for the demo. Study modules simplify the original materials; the materials themselves stay the source of truth.
- Test questions are fixed in `quiz.json` (random order and selection, no question bank generator).
- Best on a computer: the plant map needs a wide screen.
