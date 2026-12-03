# Pitch script: Leader on Duty (4 minutes)

The slot is 5 minutes. The script takes about 3:45, so there is room for a slow start or a question.
The demo video (76 seconds) is part of the deck, so no live demo is needed.

## Files

| File | Use it for |
|---|---|
| `index.html` | **Present from this.** Open it in Chrome, Edge or Firefox. The demo video plays inside slide 5. |
| `leader-on-duty.pptx` | PowerPoint copy with the video on slide 5 and this script as speaker notes. Slides are pictures, so edit `index.html` and rebuild instead. |
| `leader-on-duty.pdf` | Upload or print. Slide 5 shows a still frame; the video is `assets/demo.mp4`. |
| `assets/demo.mp4` | The demo video on its own (1280×720, no sound, captions burned in). |
| `assets/shot-*.png`, `assets/card-*.png` | Stills from the demo for slides, README or Slack. |
| `tools/` | Scripts that record the video and export the deck. Not needed to present. |

### Keys in `index.html`

| Key | Action |
|---|---|
| → or Space | Next slide (also starts the timer) |
| ← | Previous slide |
| F | Full screen |
| N | Speaker notes at the bottom of the screen |
| T | Timer: time since the first slide change against 4:00 |
| Home | Back to the first slide |

The video starts by itself when slide 5 opens and pauses when you leave it. Click the video to pause or play.
In PowerPoint, click the video to start it.

## Timing

| # | Slide | Time | Length |
|---|---|---|---|
| 1 | Title | 0:00–0:10 | 10 s |
| 2 | Onboarding today | 0:10–0:35 | 25 s |
| 3 | The problem: AI answers the quiz | 0:35–0:55 | 20 s |
| 4 | Our idea | 0:55–1:10 | 15 s |
| 5 | **Demo video** | 1:10–2:30 | 80 s |
| 6 | Why the AI shortcut stops paying off | 2:30–3:00 | 30 s |
| 7 | Motivation: stars, quiz, voucher | 3:00–3:20 | 20 s |
| 8 | Ready for HR, next steps | 3:20–3:45 | 25 s |
| 9 | Thank you | 3:45–3:55 | 10 s |

If you run late, shorten slide 8 to one sentence: "All content is editable by HR without code, and next we add an AI coach, an HR view and company sign-in."

## What to say

### 1. Title (0:00–0:10)

> Hi, we are team 42Power. This is Leader on Duty: onboarding for new leaders that you play instead of clicking through.

### 2. Onboarding today (0:10–0:35)

On screen: presentations → a quiz every few slides → next topic → final test with 90–100 %.

> Today a new leader gets many presentations, each with lots of slides and videos. Every few slides there is a quiz with one question. Then the next topic. At the very end comes a final test where you need 90 to 100 percent to finish. Hours of passive watching, and the real goal becomes: just get through it.

### 3. The problem (0:35–0:55)

> And that is the problem. Sooner or later, most people paste the questions into an AI and let it answer. It is boring, single questions are perfect for copy and paste, and the perfect score at the end proves nothing.

### 4. Our idea (0:55–1:10)

> Our idea: don't read the rules, live them. The same onboarding content becomes a game about your first year as a leader. Short shifts, real decisions, and a way to prove what you know. Let me show you.

Press → right after "Let me show you". The video starts by itself.

### 5. Demo video (1:10–2:30)

The video has captions, so the speech can be short. Say each line when its scene appears (time = position in the video).

| Video | On screen | Say |
|---|---|---|
| 0:02 | Journey screen | This is the journey: six levels, your first year as a leader. |
| 0:06 | Locked quiz button, hint | The quiz for the third star is always visible. It opens at two stars. |
| 0:10 | Level briefing | Each level is one shift. |
| 0:16 | Picking the team | Map tasks: I choose who goes. Skills don't add up, one person must have the level, so I take Lucie. |
| 0:20 | Decision on site | On site I decide by company rules. |
| 0:24 | Feedback, bonus unlocked | A good call opens a bonus quest… |
| 0:28 | Email arrives | …and it arrives as an email. |
| 0:32 | Email with replies | Nobody is sent. I just pick the best reply. |
| 0:40 | Shift report | The report shows stars, emails and bonuses. |
| 0:44 | Level quiz | I had two stars, so instead of replaying I pass a five-question quiz. |
| 0:52 | ★★★ | Third star. |
| 0:56 | Knowledge test | Already know the material? Take the test. |
| 1:04 | Test result, recommendations | Fail it, and you get study notes and the levels to practise. |
| 1:08 | Voucher | All 18 stars win a Škoda Shop voucher. |
| 1:12 | Czech version | And it all works in Czech and English. |

When the video ends (about 2:26), press →.

### 6. Why the AI shortcut stops paying off (2:30–3:00)

> Why does this help against AI cheating? We can't block AI, but we make it pointless. Playing is the fun part: letting an AI play for you is like reading a walkthrough. The map can't be pasted: stars also depend on sending the right people at the right time. Mistakes teach instead of blocking: you see the rule at once and can replay. And there are many small, changing decisions, not one list of questions.

### 7. Motivation (3:00–3:20)

> XP and ranks replace the long presentation. Each level has three stars. With two stars, a short quiz gives the third, and the button is visible from the start. All 18 stars win a Škoda Shop voucher. Experienced leaders can take the test and, if they fail, get the exact levels to practise.

### 8. Ready for HR (3:20–3:45)

> And it's ready for HR. All content is JSON with an admin editor, so HR adds tasks, emails and follow-ups without code. A content check catches mistakes, it's in Czech and English, and it only needs Node.js. Next: an AI coach that explains rules instead of giving answers, an HR view of weak topics, and company sign-in.

### 9. Thank you (3:45–3:55)

> Leader on Duty: learn the rules by living them. Thank you, we're happy to take questions.

## Possible questions

| Question | Short answer |
|---|---|
| Can people still use AI? | Yes, we can't block it. But most of the score comes from playing the map, mistakes are explained at once, and the pass mark is 80 %, so there is little reason to cheat. |
| Is the content real? | The dilemmas and the test are short summaries of the onboarding materials in our own words. People, places and incidents are fictional. |
| Is the voucher real? | It is a demo reward. The code is generated per user and is not a real voucher. |
| How does HR add content? | In the admin view (`/admin.html`) or by editing JSON in `config/content/`. `make check` validates it. |
| How long is a level? | 5–15 minutes. Six levels cover the first year. |

## Before you present

- [ ] Open `index.html` in the browser you will use, press F, go to slide 5 and check that the video plays. Press Home to go back.
- [ ] Turn off notifications and close other windows.
- [ ] Rehearse once with the timer (T). Aim for 3:45.
- [ ] Have a backup on a USB stick: `leader-on-duty.pdf` and `assets/demo.mp4`.

**If the video does not play in the deck,** open `assets/demo.mp4` in a video player and narrate from the table above.
**If you want a live demo instead,** run `make run`, open http://127.0.0.1:8000/web/, sign in as `leader` / `leader123` (dummy test login from `.env.example`) and open **Games → Leader on Duty**. (`tools/record-demo.mjs` still expects the old standalone game on port 8080.) A live demo takes longer than the video; keep it to the email, the quiz and the voucher.

## Rebuilding the video and the deck

Only needed after changes to the game or the slides. The tools are separate from the game and are not needed to run it.

```bash
cd docs/presentation/tools
npm ci
npx playwright install chromium
```

Record the demo (the game must be running with `make run`; needs `ffmpeg`). It uses its own browser profile and the dummy `leader` login, so your own progress is not touched:

```bash
node record-demo.mjs
```

Export the PDF and PPTX from `index.html`:

```bash
node build-deck.mjs
```

`record-demo.mjs` writes `assets/demo.mp4`, the poster and the stills. Waiting parts are sped up 4× (marked "fast-forward" in the video) and random outcomes use a fixed seed, so each recording looks the same.
