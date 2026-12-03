# Daily Four puzzles

One JSON file per puzzle. Puzzles rotate in file-name order, one per day, starting with the first file on 1 January 2026, so everyone plays the same puzzle on the same day. Add a file to make the rotation longer. Synthetic content only: no real people or internal data.

- `id`: unique, lower case.
- `theme`: a short hint shown above the grid (`cs` and `en`).
- `groups`: exactly four groups with `level` 1, 2, 3 and 4 (easiest to hardest; shown yellow, green, blue and purple).
  - `title`: what the group has in common.
  - `items`: exactly four tiles, each with `cs` and `en`. A tile text must not appear twice in a puzzle. Keep tiles short (about 25 characters) so they fit on a phone.
  - `why`: the explanation shown when the group is found. This is the learning part, so make it worth reading.
  - `search` (optional): a library search for "Read more in the library". It is hidden when the library finds nothing.

Good puzzles have a trap: a tile that seems to fit two groups (for example "Measure" in DMAIC next to "Measurable" in SMART). Explain the trap in `why`.

Run `make test` after editing: `tests/test_daily.py` checks every puzzle.
