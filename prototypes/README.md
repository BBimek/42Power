# Team prototypes

Earlier prototypes by teammates. Leader on Duty has moved into Leader Hub (`web/duty/`, `config/duty/`, `#/duty`), and so has Škoda Training Academy (`web/academy/`, `#/academy`, hidden from the Games page for now; its older routine-budget mock-up was removed). They are kept unchanged apart from file paths, and Leader Hub only links to them.

| Folder | Author | How it runs |
|---|---|---|
| `manager-simulator/` | Denis | Static page, served by Leader Hub at `/prototypes/manager-simulator/` |

## How the links work

Each folder has a `prototype.json`:

- `title`, `description`: `{ "en", "cs" }` text shown in Leader Hub under "Prototypes"
- `author`: name shown next to the link
- `entry`: a static file in the folder that Leader Hub serves, **or**
- `url`: an external address (for prototypes with their own server), plus `run`: the command that starts it

Leader Hub serves static prototype pages in a sandbox (`Content-Security-Policy: sandbox allow-scripts`), so they cannot read the Leader Hub login or call its API.

## Removing a prototype

Delete its folder. The link disappears from Leader Hub automatically.
