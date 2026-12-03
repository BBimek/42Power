# Journey configuration

Each `*.json` file in this folder is one journey. The file name (without `.json`) is the journey ID.
Admin edits made in the app are saved to `data/state/journeys/<id>.json` and override the seed file here.
Delete that state file to go back to the seed.

All user-facing text is bilingual: `{ "cs": "…", "en": "…" }`.

## Schema

```jsonc
{
  "id": "new-leader",                       // same as the file name
  "version": 1,
  "title": { "cs": "…", "en": "…" },
  "description": { "cs": "…", "en": "…" },
  "levels": [
    {
      "id": "level-1",                      // unique in the journey
      "label": { "cs": "1. týden", "en": "Week 1" },  // optional: shown instead of "Level 1"
      "anytime": false,                     // optional: true = always open, does not block later levels
      "title": { "cs": "…", "en": "…" },
      "description": { "cs": "…", "en": "…" },
      "icon": "🚀",                          // one emoji
      "missions": [
        {
          "id": "m-welcome",                // unique in the journey
          "title": { "cs": "…", "en": "…" },
          "summary": { "cs": "…", "en": "…" },
          "category": "transition_leadership",  // id from config/categories.json
          "audience": "all",                // "all" | "first_time" | "experienced"
          "required": true,                 // required missions unlock the next level
          "estimated_minutes": 10,
          "steps": [ /* see step types below */ ]
        }
      ]
    }
  ],
  "assistant_prompts": [ { "cs": "…", "en": "…" } ],  // optional: suggested questions on the assistant page
  "badges": [
    {
      "id": "first-mission",
      "title": { "cs": "…", "en": "…" },
      "description": { "cs": "…", "en": "…" },
      "icon": "🏅",
      "rule": { "type": "missions_completed", "count": 1 }
      // rule types: missions_completed {count}, level_completed {level},
      // perfect_quiz {count}, real_life_done {count}, reflections {count},
      // streak_days {count}, xp {count}
    }
  ]
}
```

## Step types

Every step has `id` (unique in the mission), `type`, `title` and `xp`.
Optional `sources` is a list of file names from `data/raw/` (for example `"Onboarding - vacation.pptx"`).
The app finds the matching record in `data/processed/documents.json` and can open or play it.

| Type | Extra fields | Completed when |
|---|---|---|
| `article` | `body` (bilingual, Markdown-like plain text) | The user marks it as read |
| `video` / `audio` | `sources` (media file), optional `body` | The user marks it as watched |
| `module` | `body`, `sources` (slides, PDF) | The user marks it as done |
| `quiz` | `questions`: `[{ "question", "options": [bilingual], "correct": 0, "explanation" }]` | All questions answered; perfect score gives a bonus |
| `scenario` | `situation`, `choices`: `[{ "text", "feedback", "score": 0-2 }]` | A choice is made; best choice gives full XP |
| `reflect` | `prompt`, optional `min_chars` | A note of at least `min_chars` characters is saved |
| `real_life` | `body`, `checklist`: `[bilingual]` | The user confirms the action is done |
| `discovery` | `body`, `answer_hint`, optional `accepted_answers` (list of strings) | The user finds the item in the library or enters an accepted answer |
| `assistant` | `prompt` (suggested question) | The user asks the AI assistant a question |
| `week` | `week` (id of a file in `config/game/weeks/`) | The server finishes a week run with at least one star; XP scales with the score |
