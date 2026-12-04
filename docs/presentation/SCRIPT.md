# Pitch script (5 minutes)

Open `index.html` in a browser. → next slide, F full screen, N speaker notes, T timer. One or two speakers; the whole team comes up for questions.

| # | Slide | Time | Say |
|---|---|---|---|
| 1 | Team | 0:00–0:15 | We are team 42Power. Ondřej built Leader Hub and the library, Alex and Denis the game. |
| 2 | Problem | 0:15–0:30 | A new leader gets slides and a quiz that AI answers in seconds. The hard situations, like leading former colleagues or a conflict on the line, nobody trains. |
| 3 | Solution | 0:30–1:10 | Leader Hub has three parts: Leader on Duty, a shift game and the start page; the knowledge library with an assistant that cites its sources; and My people, who to call and whether they are at work. |
| 4 | Why it works | 1:10–1:30 | Conflicts in the game are real cases solved with the real library and contacts. AI can't play the map for you. Experienced leaders take a test and skip. HR edits everything without code. |
| 5 | Demo video | 1:30–4:30 | Talk over the video (plan below). |
| 6 | What's next | 4:30–5:00 | Real materials and company sign-in, a 90-day pilot with five new leaders, and an HR view of weak topics. |
| 7 | Questions | — | Thank you. |

## Recording the demo (3 minutes)

Record the screen (Windows: Win+Alt+R with Xbox Game Bar, or OBS) and save it as `assets/demo.mp4`. Log in as `leader` / `leader123`.

1. **0:00** Log in: Leader on Duty opens with the journey card (rank, XP, levels).
2. **0:15** Start a level: send people with the right skills to a marker, answer a decision, reply to an email.
3. **1:00** A 🔥 major conflict: the case opens, pick the moves, see the stars.
4. **1:40** Shift report and the quiz for the third star.
5. **2:00** Knowledge library: filter by topic, open a document, ask a question in *Ask the library* and show the sources.
6. **2:30** My people: who is at work now, mark someone as met, add a note.
7. **2:50** Log in as `admin`: the Leaders overview.

## Likely questions

| Question | Short answer |
|---|---|
| Can people still use AI? | Yes, but most of the score comes from playing the map, and mistakes are explained at once, so there is little reason to cheat. |
| Is the content real? | Summaries of the onboarding materials in our own words. People, places and incidents are fictional. |
| How does HR add content? | In the admin pages or by editing JSON in `config/`. `make check` and `make test` validate it. |
| What does the AI do? | With an API key, Claude writes titles and summaries of the materials, answers questions only from them with sources, and reads your own words in the challenge cases. Without a key everything still works. |
| How do I run it? | `make setup`, `make ingest`, `make run`, or `docker compose up --build`. |
