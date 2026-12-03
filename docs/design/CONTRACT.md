# Design contract – Leader Hub journey

## Product surface and job

- **Surface:** the Leader Hub app: the journey (`web/index.html`: login, profile setup, journey map, mission player, assistant, admin) and the knowledge library (`#/library` in the same page). They share one shell: sidebar navigation, a topbar and a mobile drawer (`web/js/shell.js`).
- **User's job:** a new leader opens the app between meetings, sees where they are and finishes the next short mission (2–15 minutes).
- **Primary action:** "Continue" on the next mission. It must be visible in the first mobile viewport without scrolling.
- **Hierarchy on the map:** 1) next mission and progress (XP, rank, streak), 2) the route of missions in the current level, 3) later levels, badges and tools.

## Direction

- **Source:** the Škoda visual identity (skoda-auto.cz "Nová identita Škoda") as already used by the knowledge library. `web/css/brand.css` holds the tokens and components; the journey adds only game parts in `web/css/journey.css`.
- **Tone:** confident and calm, with a playful layer. It should feel like a professional tool with game feedback, not a children's game.
- **Type and shape:** flat 2D, light (300) headings, uppercase letter-spaced buttons, white cards on a pale green page, emerald hero panels.
- **Memorable detail:** the journey is a **road**. Missions are stops on a dark, lane-marked road, levels are milestone signs (`L1`–`L5`) and the current stop has a "You are here" marker. This fits a car maker and the word "journey".
- **Palette:**
  - Emerald `#0E3A2F` is the structure (sidebar mark, hero, signs, road).
  - Electric Green `#78FAAE` is for action and the current position.
  - Castleton `#006149` and Honeydew `#E6F8ED` are for done.
  - Neutral greys with a lock icon are for locked items.
  - Muted text is `#5A6C64` so every text colour meets WCAG AA on white and the light tints.

## Checkable constraints

| # | Constraint | Check |
|---|---|---|
| C1 | Mobile header height ≤ 64px, one row, no wrapping; navigation is in a drawer behind the menu button | Screenshot at 390x844, drawer screenshots |
| C2 | "Up next" card with the Continue button is above the fold at 390x844 | Screenshot at 390x844 |
| C3 | Mission states (done, current, available, locked) differ by icon **and** colour, not colour alone | Map screenshots |
| C4 | Text contrast ≥ 4.5:1; Lighthouse accessibility ≥ 95 | Lighthouse |
| C5 | Touch targets ≥ 44px on mobile | Inspection of nav buttons and nodes |
| C6 | No horizontal scroll at 390px; long mission titles wrap | Screenshots, `scrollWidth` check |
| C7 | `prefers-reduced-motion` disables pulse and confetti | CSS review |
| C8 | Every content state has visible feedback and a next action (table below) | Rendered checks |
| C9 | Journey and library use the same sidebar, topbar and buttons; team prototypes appear only as removable links | Screenshots of both pages |

## Content states

| State | Trigger | Feedback and next action |
|---|---|---|
| Loading | First load, fetching session and journey | Spinner with a stable area (view min-height); no layout jump of the header |
| Empty | No journey files, or the whole journey completed | "No journey found" with an admin hint; or "You have completed the journey" with links to the assistant and library |
| Error | API or network failure | Message with a Retry button inside the app shell (boot), inline error text in forms and steps |
| Partial | `data/processed` missing or a source file not ingested | The step still works; the missing file shows "not in data/raw yet, run ingest" |
| Success | Step, mission or level done | +XP toast, celebration dialog with badges, level unlock and a rating, then back to the map |
| Permission | Not logged in, or a leader opens `#/admin` | Login screen; "Admin access required" with a link back to the map |

## Target viewports

`390x844` (phone) and `1440x900` (laptop).
