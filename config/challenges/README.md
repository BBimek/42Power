# Open challenges

One JSON file per challenge, played in `order`. Synthetic content only. Every text field has `cs` and `en`.

- `id`, `order`, `icon`, `minutes`, `title`, `teaser` (shown in the list).
- `why`: `text` (why this situation matters, from research) and `link` (https source, shown as "Source ↗"). The current set is based on the Center for Creative Leadership's 12 most common challenges of first-time managers, Gallup's manager research, everyday situations of production supervisors and the conversations managers dread most (CMI, SHRM): mental health, alcohol, harassment, pay, ending employment, rumours, hygiene and owning your own mistakes.
- `clues`: hints for the Investigate step, each with `text` and either `search` (opens the library with this search typed in) or `people: true` (links to My people).
- `scenario`: chat lines, each `{"from": <person id>, "text": {...}}`. Person ids come from `config/game/people.json` or `directory.json`.
- `objective`: what the player must achieve.
- `limits`: `pins` (case file size) and `actions` (how many moves the player may pick).
- `criteria`: what the plan is judged on. Each has `id`, `title`, `good` (what good looks like, shown in the verdict), `any` (items that meet it: `doc:<document id>`, `person:<id>` or `action:<id>`), optional `min` (how many of them are needed, default 1), `must: true` (a missed must fails the plan: safety, company rules, honest promises), `default: true` (met unless a move breaks it) and `sources` (documents and people linked in the verdict).
- `actions`: the moves. Each has `id`, `text`, `feedback` and optional `breaks` (criteria this move fails, for tempting but wrong moves).
- `model_answer`: shown after submitting.
- `reward`: `id` (`rims`, `lights`, `paint`, `spoiler`, `tint`, `roofbox`, `plate`, `mirror`, `foglights`, `badge`, `exhaust`, `mudflaps`, `antenna`, `stripes` and `sunroof` are drawn on the car; add the drawing in `web/js/challenges.js` for a new one) and `title`.

Document ids are the library ids (`doc_…` in `data/processed/documents.json`), which stay the same for the same file in `data/raw`. Use files from `data/raw`, not uploads, so every teammate has them. A document that is not in the library is left out of the verdict links, and a search hint that finds nothing is not shown.

Documents must help, never be required: every criterion that lists documents also needs a move or a person, so a challenge can get three stars with an empty library (another company's files). The tests check this.

When `LLM_API_KEY` is set, Claude also reads the player's own words against `title` and `good`. Run `make test` after editing: `tests/test_challenges.py` checks the content and that every challenge can get three stars within its limits.
