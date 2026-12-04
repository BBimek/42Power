# Leader on Duty

A shift game for new team leaders in a fictional car plant, by Alex and Denis. It is the start page of Leader Hub (`#/duty`). This folder holds the game content; the code is in `src/web/duty/`.

## How it works

- Each level is one shift (5–15 minutes) on a plant map. **Map tasks** need team members with the right skills; **emails** need the right reply.
- Decisions follow company rules and unlock handbook rules. Good calls open 🎁 bonus tasks, bad ones come back as ↪ follow-ups.
- 🔥 **Major conflicts** open a case from the open challenges (`config/challenges/`). Its stars decide how the conflict ends.
- XP, ranks, 3 stars per level and badges. With 2 ★ a short quiz gives the third star. A **knowledge test** lets experienced leaders skip levels.

English and Czech. People, places and incidents are synthetic.

## Run

`make run`, log in (test login in the main README) and the game opens. Progress is saved per account in `data/state/`. Admins have an **Admin** button that opens the content editor (`/web/duty/admin.html`), which saves the files in this folder.

## Content

| File | What |
|---|---|
| `journey.json` | Title, description, level order, XP goal and ranks |
| `levels/*.json` | One file per level: time window, team, events, decisions |
| `locations.json` | The plant map |
| `team.json` | The leader and team members with their skills |
| `contacts.json` | Key people you can meet |
| `policies.json` | Handbook rules, linked to study modules |
| `modules.json` | Study modules from the onboarding materials |
| `quiz.json` | Knowledge test and level quiz questions |

Check the content after every change (Node.js 18+):

```sh
make check
```

## Adding an event to a level

- **Map task:** `at` (time), `location`, `needs` (`skills`, `people`, optional `maxPeople`), optional `leader` (`required` or `preferred`), `contact` and a `decision` linked to a `policy`.
- **Email:** `"type": "email"`, `from`, `text`, `expires` (minutes to reply) and a `decision`.
- **Major conflict:** `"type": "conflict"`, `"challenge": "<challenge id>"`, `"leader": "required"` and no `decision`.
- **Follow-up:** put it in the level's `followups` with a `delay` instead of `at`, and trigger it with `"next": "<id>"` on a decision option.

Each level needs at least 5 decisions for its quiz. The pitch deck and demo video are in `docs/presentation/`.
