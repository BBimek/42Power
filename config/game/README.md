# Game content

Synthetic content for My people and Drive through time. All names are invented.

- `people.json`: `groups` and `people`. A person has `id`, `group`, `known` (in your deck from day one), `initials`, `color`, `name`, and bilingual `role`, `where` (their room), `helps`, `not_my_area` (kept from the former week card game, not shown at the moment) and `ask_about` (short topics shown on the card). `hours` (`{"days": [1-7], "from": "HH:MM", "to": "HH:MM"}`, Prague time) shows whether they are at work. `phone` and `email` are dummy values.
- `directory.json`: other people in the company that users can add to My people ("Add people"). Same fields as a person plus `department`; ids start with `d-`.
- `company.json`: the mission, values and the four compass `pillars` used on cards, plus the source documents.
- `history.json`: the "Drive through time" game. `title`, `intro`, `sources` (links shown on the results page) and `eras`. Each era has `id`, `years`, `title`, `vehicle` (`kind`: bicycle, motorcycle, veteran, twenties, thirties, fifties, sixties, eighties, nineties or ev; `name`, `color`, `top_kmh`), `sky` (sepia, classic, war, modern or electric), optional `sober: true` (no points race, muted look), `facts` (`year`, a short `text` headline shown over the road and a longer `detail` for the logbook), one `question` (`text`, `options`, `correct`, `explanation`; `correct` and `explanation` stay on the server and each question is a milestone), a `lesson` for leaders and `links` (https only). The facts come from public sources (skoda-auto.com history and milestones, Wikipedia); check them there before changing a date.

Run `make test` after editing; `tests/test_people.py` checks that people, the directory and the history content are valid.
