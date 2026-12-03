# Team prototypes

Earlier prototypes by teammates. They are kept unchanged apart from file paths, and Leader Hub only links to them.

| Folder | Author | How it runs |
|---|---|---|
| `leader-on-duty/` | Alex | Own Node.js server: `make run-duty`, then http://localhost:8080. Content check: `make check`. See its README. |
| `manager-simulator/` | Denis | Static page, served by Leader Hub at `/prototypes/manager-simulator/` |
| `routine-budget/` | johtadro | Static page, served by Leader Hub at `/prototypes/routine-budget/` |
| `training-academy/` | johtadro | Static page, served by Leader Hub at `/prototypes/training-academy/` (game only). The AI coach needs its own Groq bridge: `make run-academy` with `GROQ_API_KEY` in `.env`. Notes in `README_AR.md` (Arabic). |

## How the links work

Each folder has a `prototype.json`:

- `title`, `description`: `{ "en", "cs" }` text shown in Leader Hub under "Prototypes"
- `author`: name shown next to the link
- `entry`: a static file in the folder that Leader Hub serves, **or**
- `url`: an external address (for prototypes with their own server), plus `run`: the command that starts it

Leader Hub serves static prototype pages in a sandbox (`Content-Security-Policy: sandbox allow-scripts`), so they cannot read the Leader Hub login or call its API.

## Removing a prototype

Delete its folder. The link disappears from Leader Hub automatically. For `leader-on-duty/`, also delete the `run-duty` and `check` targets in `Makefile`, its entry in `.claude/launch.json`, and `PORT`, `APP_PLAYER_USER` and `APP_PLAYER_PASSWORD` in `.env.example`. For `training-academy/`, also delete the `run-academy` target and `GROQ_API_KEY` in `.env.example`.
