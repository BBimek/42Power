# Pitch script (5 minutes)

Present `leader-hub.pptx` (PowerPoint, Škoda look; rebuild with `.venv/bin/python docs/presentation/tools/build_pptx.py`) or open `index.html` in a browser. → next slide, F full screen, N speaker notes, T timer. One or two speakers; the whole team comes up for questions.

| # | Slide | Time | Say |
|---|---|---|---|
| 1 | Team | 0:00–0:15 | We are team 42Power: Ondřej Šimek built Leader Hub and the library, Alexey Afanasyev and Denis Bykov the game, John Tadrous the Training Academy prototype and AI coach. |
| 2 | Struggles | 0:15–0:30 | We found three struggles: scattered information, many new people at once, and unfamiliar systems and situations. |
| 3 | Solution | 0:30–1:10 | One answer for each: the knowledge library for scattered information, My people for the new people, and the Leader on Duty game for unfamiliar systems. (PowerPoint slide 4 shows how the game works.) |
| 4 | Why it works | 1:10–1:30 | Conflicts in the game are real cases solved with the real library and contacts. AI can't play the map for you. Experienced leaders take a test and skip. HR edits everything without code. |
| 5 | Demo video | 1:30–4:30 | Click the video (68 s, no sound) and talk over it (below). Then show the Knowledge library and My people live, or move on early. |
| 6 | What's next | 4:30–5:00 | Real materials and company sign-in, a 90-day pilot with five new leaders, and an HR view of weak topics. |
| 7 | Questions | — | Thank you. |

## The demo video

`assets/demo.mp4` (68 s, no sound) is a sped-up screen recording of Leader on Duty: log in, the journey card, a shift with a line stop, the call and the overtime email, then the learning journey, My people and the Knowledge library. Say over it:

1. You send the people with the right skills to the incident.
2. You make the call by company rules, and the game tells you why it was right and unlocks the handbook rule.
3. Emails like this one arrive at the same time, just as in real life.

Live after the video (optional): the Knowledge library with *Ask the library* and its sources, then My people. Log in as `leader` / `leader123`.


| Question | Short answer |
|---|---|
| Can people still use AI? | Yes, but most of the score comes from playing the map, and mistakes are explained at once, so there is little reason to cheat. |
| Is the content real? | Summaries of the onboarding materials in our own words. People, places and incidents are fictional. |
| How does HR add content? | In the admin pages or by editing JSON in `config/`. `make check` and `make test` validate it. |
| What does the AI do? | With an API key, Claude writes titles and summaries of the materials, answers questions only from them with sources, and reads your own words in the challenge cases. Without a key everything still works. |
| How do I run it? | `make setup`, `make ingest`, `make run`, or `docker compose up --build`. |
