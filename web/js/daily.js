// Daily Four (#/daily): one shared puzzle a day. Sort 16 tiles into 4 hidden groups, at most 4 mistakes.
// Every solved group explains why it belongs together; a leaderboard and a shareable result grid add competition.
// Content: config/daily. Server: src/leaderhub/daily.py (guesses are checked there). Styles: web/css/daily.css.
(() => {
  "use strict";
  const L = window.LeaderHub;
  if (!L) return;
  const { h, t, tx, api, toast, show, VIEWS } = L;

  L.addText({
    en: {
      dyTitle: "Daily Four", dyTile: "Daily Four", dyTileLead: "Today's puzzle: find four groups of four. Four mistakes and the day is over. Same puzzle for everyone.",
      dyLead: "Find four groups of four tiles that belong together. You can make four mistakes. Everyone gets the same puzzle – a new one every day.",
      dyNo: "No.", dyTheme: "Today", dyMistakes: "Mistakes left", dyShuffle: "Shuffle", dyDeselect: "Deselect all", dySubmit: "Submit",
      dyPick: "Pick four tiles", dyOneAway: "One away…", dyWrong: "Not a group.", dyRepeat: "You already tried those four.", dyCorrect: "Group found!",
      dyWon: "Solved!", dyLost: "Out of mistakes – here are all the groups.", dyTime: "Time", dyStreak: "Streak",
      dyShare: "Copy my result", dyCopied: "Result copied – paste it to your team chat.", dyNext: "Next puzzle in",
      dyBoard: "Today's leaderboard", dyBoardEmpty: "Nobody has finished today's puzzle yet. Be the first!", dyYou: "you",
      dyRank: "#", dyPlayer: "Player", dyFound: "Groups", dyMiss: "Mistakes", dyReadMore: "Read more in the library",
      dyPlayed: "Played today", dyNotPlayed: "Not played today", dyFinishedBy: "finished today",
    },
    cs: {
      dyTitle: "Denní čtyřka", dyTile: "Denní čtyřka", dyTileLead: "Dnešní hádanka: najděte čtyři skupiny po čtyřech. Čtyři chyby a pro dnešek konec. Stejná hádanka pro všechny.",
      dyLead: "Najděte čtyři skupiny po čtyřech dlaždicích, které k sobě patří. Můžete udělat čtyři chyby. Všichni mají stejnou hádanku – každý den novou.",
      dyNo: "č.", dyTheme: "Dnes", dyMistakes: "Zbývající chyby", dyShuffle: "Zamíchat", dyDeselect: "Zrušit výběr", dySubmit: "Odeslat",
      dyPick: "Vyberte čtyři dlaždice", dyOneAway: "Jedna vedle…", dyWrong: "Tohle skupina není.", dyRepeat: "Tuhle čtveřici už jste zkoušeli.", dyCorrect: "Skupina nalezena!",
      dyWon: "Vyřešeno!", dyLost: "Došly chyby – tady jsou všechny skupiny.", dyTime: "Čas", dyStreak: "Série",
      dyShare: "Zkopírovat výsledek", dyCopied: "Výsledek zkopírován – vložte ho do týmového chatu.", dyNext: "Další hádanka za",
      dyBoard: "Dnešní žebříček", dyBoardEmpty: "Dnešní hádanku zatím nikdo nedokončil. Buďte první!", dyYou: "vy",
      dyRank: "#", dyPlayer: "Hráč", dyFound: "Skupiny", dyMiss: "Chyby", dyReadMore: "Přečíst víc v knihovně",
      dyPlayed: "Dnes odehráno", dyNotPlayed: "Dnes neodehráno", dyFinishedBy: "dnes dokončilo",
    },
  });

  const EMOJI = { 1: "🟨", 2: "🟩", 3: "🟦", 4: "🟪" };
  const clock = (s) => (s == null ? "–" : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`);

  L.dailySummary = () => api("GET", "/api/daily/summary");

  let selected = new Set();
  let order = null; // the player's own shuffle, kept between guesses

  VIEWS.daily = async () => {
    show(h("div", { class: "state-panel" }, h("div", { class: "spinner", "aria-hidden": "true" })));
    let state;
    try { state = await api("GET", "/api/daily"); } catch (err) {
      return show(h("div", { class: "state-panel", role: "alert" }, h("strong", null, err.message)));
    }
    render(state);
  };

  function render(state, note = "") {
    const ids = state.tiles.map((x) => x.id);
    selected = new Set([...selected].filter((id) => ids.includes(id)));
    if (!order || order.length !== ids.length || order.some((id) => !ids.includes(id))) order = ids;
    const tiles = order.map((id) => state.tiles.find((x) => x.id === id));

    const submit = h("button", { class: "btn", type: "button", disabled: selected.size !== 4 ? true : null, onclick: () => send(state) }, t("dySubmit"));
    const grid = h("div", { class: "daily-grid", role: "group", "aria-label": t("dyPick") }, tiles.map((tile) =>
      h("button", { class: `daily-tile ${selected.has(tile.id) ? "on" : ""}`, type: "button", "aria-pressed": String(selected.has(tile.id)),
        disabled: state.done ? true : null,
        onclick: (event) => {
          if (selected.has(tile.id)) selected.delete(tile.id);
          else if (selected.size < 4) selected.add(tile.id);
          event.currentTarget.classList.toggle("on", selected.has(tile.id));
          event.currentTarget.setAttribute("aria-pressed", String(selected.has(tile.id)));
          submit.disabled = selected.size !== 4;
        } }, tx(tile.text))));

    const left = state.max_mistakes - state.mistakes;
    show(h("div", { class: "daily-page" },
      h("header", { class: "people-head" }, h("div", null,
        h("span", { class: "eyebrow-small" }, `${t("dyTitle")} · ${t("dyNo")} ${state.number} · ${t("dyTheme")}: ${tx(state.theme)}`),
        h("h1", null, "🧩 ", t("dyTitle")), h("p", { class: "muted" }, t("dyLead")))),
      h("div", { class: "daily-board" },
        h("ol", { class: "daily-found" }, state.found.map(groupRow)),
        state.done ? null : grid,
        state.done ? null : h("div", { class: "daily-controls" },
          h("p", { class: "daily-mistakes" }, `${t("dyMistakes")}: `,
            h("span", { class: "dots", "aria-label": `${left}/${state.max_mistakes}` }, "●".repeat(left), h("span", { class: "dot-off" }, "●".repeat(state.mistakes)))),
          h("p", { class: "daily-note", role: "status" }, note),
          h("div", { class: "daily-buttons" },
            h("button", { class: "btn btn-secondary btn-small", type: "button", onclick: () => { order = [...order].sort(() => Math.random() - 0.5); render(state); } }, "🔀 ", t("dyShuffle")),
            h("button", { class: "btn btn-secondary btn-small", type: "button", onclick: () => { selected.clear(); render(state); } }, t("dyDeselect")),
            submit))),
      state.done ? result(state) : null,
      h("section", { class: "card daily-leaderboard", id: "dailyBoard" }, h("h2", null, "🏆 ", t("dyBoard")), h("p", { class: "muted" }, "…"))));
    leaderboard();
  }

  function groupRow(g) {
    return h("li", { class: `daily-group level-${g.level} ${g.solved ? "" : "missed"}` },
      h("strong", null, tx(g.title)),
      h("span", { class: "daily-items" }, g.items.map((i) => tx(i)).join(" · ")),
      h("p", { class: "daily-why" }, tx(g.why)),
      g.search && L.openLibrarySearch ? h("button", { class: "link-btn daily-more", type: "button", onclick: () => L.openLibrarySearch(g.search) }, `📚 ${t("dyReadMore")} →`) : null);
  }

  async function send(state) {
    const tiles = [...selected];
    try {
      const next = await api("POST", "/api/daily/guess", { tiles });
      const note = { correct: t("dyCorrect"), one_away: t("dyOneAway"), wrong: t("dyWrong"), repeat: t("dyRepeat") }[next.result] || "";
      if (next.result === "correct") selected.clear();
      if (next.result !== "correct") document.querySelector(".daily-grid")?.classList.add("shake");
      setTimeout(() => {
        render(next, next.done ? "" : note);
        const card = document.querySelector(".daily-result.won");
        if (card && L.fx && L.fx.confetti) L.fx.confetti(card);
      }, next.result === "correct" ? 0 : 350);
    } catch (err) { toast(err.message); }
  }

  function shareText(state) {
    const rows = state.rows.map((r) => r.map((level) => EMOJI[level]).join("")).join("\n");
    return `Leader Hub · ${t("dyTitle")} ${t("dyNo")} ${state.number}\n${rows}\n${t("dyTime")} ${clock(state.seconds)}`;
  }

  function untilMidnight() {
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const m = Math.round((next - now) / 60000);
    return `${Math.floor(m / 60)} h ${m % 60} min`;
  }

  function result(state) {
    return h("section", { class: `card daily-result ${state.won ? "won" : "lost"}` },
      h("h2", null, state.won ? `🎉 ${t("dyWon")}` : t("dyLost")),
      h("p", { class: "daily-stats" },
        h("span", null, `${t("dyMiss")}: ${state.mistakes}/${state.max_mistakes}`),
        h("span", null, `${t("dyTime")}: ${clock(state.seconds)}`),
        h("span", null, `🔥 ${t("dyStreak")}: ${state.streak}`)),
      h("pre", { class: "daily-grid-share", "aria-hidden": "true" }, state.rows.map((r) => r.map((level) => EMOJI[level]).join("")).join("\n")),
      h("div", { class: "daily-buttons" },
        h("button", { class: "btn btn-small", type: "button", onclick: async () => {
          try { await navigator.clipboard.writeText(shareText(state)); toast(t("dyCopied")); } catch { toast(shareText(state)); }
        } }, "📋 ", t("dyShare")),
        h("span", { class: "muted" }, `${t("dyNext")} ${untilMidnight()}`)));
  }

  async function leaderboard() {
    const box = document.getElementById("dailyBoard");
    if (!box) return;
    let data;
    try { data = await api("GET", "/api/daily/leaderboard"); } catch { return; }
    box.replaceChildren(h("h2", null, "🏆 ", t("dyBoard")),
      data.rows.length ? h("table", { class: "daily-table" },
        h("thead", null, h("tr", null, ...[t("dyRank"), t("dyPlayer"), t("dyFound"), t("dyMiss"), t("dyTime"), t("dyStreak")].map((x) => h("th", { scope: "col" }, x)))),
        h("tbody", null, data.rows.map((r) => h("tr", { class: r.me ? "me" : "" },
          h("td", null, r.rank), h("td", null, r.user, r.me ? h("span", { class: "muted" }, ` (${t("dyYou")})`) : null),
          h("td", null, `${r.found}/4`), h("td", null, r.mistakes), h("td", null, r.won ? clock(r.seconds) : "–"), h("td", null, `🔥 ${r.streak}`)))))
        : h("p", { class: "muted" }, t("dyBoardEmpty")));
  }
})();
