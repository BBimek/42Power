# Game content

Synthetic content for My people and the week card game. All names are invented.

- `people.json`: `groups` and `people`. A person has `id`, `group`, `known` (in your deck from day one), `initials`, `color`, and bilingual `name`, `role`, `where`, `helps`, `about`, `not_my_area` (what they say when you ask them about the wrong thing).
- `company.json`: the mission, values and the four compass `pillars` used on cards, plus the source documents.
- `weeks/<id>.json`: one week. Fields: `id`, `title`, `intro`, `cards_per_day`, `cards`.

A card:

```jsonc
{
  "id": "w1-gauge", "day": 3, "from": "martin", "pillar": "customer",
  "topic": { "en": "...", "cs": "..." }, "text": { ... },
  "helpers": { "martin": { "reply": { ... }, "fact": { ... } } },  // right people; none = handle it yourself
  "actions": [
    { "id": "a", "text": { ... }, "score": 2, "trust": 5,          // score 0-2, trust change
      "meet": ["radek"], "followup": "w1-nearmiss", "result": { ... } }
  ],
  "lesson": { ... }, "sources": ["file name in the library"],
  "followup_only": false                                          // true = only appears through a followup
}
```

Points per card: the action's score plus 1 for the right person (max 3). Stars at 50, 70 and 90 % of the maximum.
Run `make test` after editing; `tests/test_week.py` checks that every card, person and follow-up is valid. Source names must match a file title in the library to show as links.
