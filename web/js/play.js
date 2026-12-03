// "My people" directory and the week card game. Uses the small API that journey.js exposes
// (window.LeaderHub). Content: config/game (people, company compass, weeks). Synthetic people only.
(() => {
  "use strict";
  const L = window.LeaderHub;
  if (!L) return;
  const { S, h, t, tx, api, toast, show, VIEWS } = L;

  L.addText({
    en: {
      peopleTitle: "My people", peopleLead: "Everyone you will work with: your manager, your team and key contacts. You meet them in the week game or in real life. Your notes are private.",
      metCount: "met", search: "Search people", statusNot_met: "Not met yet", statusMet: "Met", statusOne_to_one: "Had a 1:1",
      canHelp: "Can help with", where: "Where", learned: "What you learned", noFacts: "Play the week game to learn more about them.",
      yourNote: "Your private note", notePh: "e.g. Prefers Teams for urgent things. Wants to grow into quality.", saveNote: "Save note",
      noteSaved: "Note saved.", markStatus: "Status", meetToLearn: "Meet them to learn more.", notesAndFacts: "Notes and facts",
      compass: "Company compass", missionLabel: "Mission", noMatch: "Nobody matches your search.", playToMeet: "Play the week game",
      weekIntroTitle: "How it works", weekHow1: "Each day brings a few situation cards.", weekHow2: "Pick who you involve: the right person earns a bonus and tells you what they do.",
      weekHow3: "Pick what you do. Bad choices can come back later in the week.", weekHow4: "Earn at least one star to complete the step.",
      startWeek: "Start Monday", continueWeek: "Continue", restartWeek: "Start over", day: "Day", card: "Card", trust: "Team trust", score: "Score",
      whoQ: "Who do you involve?", nobody: "Nobody, I'll handle it", whatQ: "What do you do?", playCard: "Play this card",
      pickBoth: "Pick a person (or nobody) and an action.", points: "points", rightPerson: "Right person!", yoursToHandle: "This one was yours to handle.",
      tryAsk: "Next time ask", notMetYet: "You haven't met them yet.", betterAction: "Better choice", newContact: "New contact", noteAdded: "Added to your notes",
      comesBack: "This will come back later in the week.", remember: "Remember", why: "Why? Open the source", nextCard: "Next card",
      endDay: "End of the day", seeWeek: "See your week", weekDone: "Week complete!", weekFailed: "Not quite yet. Try again for at least one star.",
      newBest: "New best!", compassResult: "Your choices and the company compass", supported: "supported", missed: "missed",
      metThisWeek: "People you met", review: "Worth a second look", backToMission: "Back to the mission", toMap: "Back to the map",
      stepDone: "Step completed", followupTag: "Follow-up", from: "From", inbox: "Inbox / phone", factsLearned: "added to your notes",
      weekdays: "Monday,Tuesday,Wednesday,Thursday,Friday,Saturday,Sunday", loadingWeek: "Shuffling the cards…"
    },
    cs: {
      peopleTitle: "Moji lidé", peopleLead: "Všichni, se kterými budete pracovat: nadřízená, váš tým a klíčové kontakty. Poznáte je ve hře týdne nebo v reálu. Vaše poznámky jsou soukromé.",
      metCount: "poznáno", search: "Hledat lidi", statusNot_met: "Zatím nepoznáno", statusMet: "Poznáno", statusOne_to_one: "Proběhlo 1:1",
      canHelp: "Pomůže s", where: "Kde", learned: "Co jste se dozvěděli", noFacts: "Zahrajte si hru týdne a dozvíte se o nich víc.",
      yourNote: "Vaše soukromá poznámka", notePh: "např. Na urgentní věci preferuje Teams. Chce se rozvíjet v kvalitě.", saveNote: "Uložit poznámku",
      noteSaved: "Poznámka uložena.", markStatus: "Stav", meetToLearn: "Poznejte je a dozvíte se víc.", notesAndFacts: "Poznámky a fakta",
      compass: "Firemní kompas", missionLabel: "Poslání", noMatch: "Hledání neodpovídá nikdo.", playToMeet: "Zahrát hru týdne",
      weekIntroTitle: "Jak se hraje", weekHow1: "Každý den přinese několik karet se situacemi.", weekHow2: "Vyberte, koho zapojíte: správný člověk přinese bonus a řekne vám, s čím pomáhá.",
      weekHow3: "Vyberte, co uděláte. Špatná rozhodnutí se mohou později v týdnu vrátit.", weekHow4: "K dokončení kroku získejte aspoň jednu hvězdu.",
      startWeek: "Začít pondělím", continueWeek: "Pokračovat", restartWeek: "Začít znovu", day: "Den", card: "Karta", trust: "Důvěra týmu", score: "Skóre",
      whoQ: "Koho zapojíte?", nobody: "Nikoho, vyřeším to sám", whatQ: "Co uděláte?", playCard: "Zahrát kartu",
      pickBoth: "Vyberte člověka (nebo nikoho) a akci.", points: "bodů", rightPerson: "Správný člověk!", yoursToHandle: "Tohle bylo na vás.",
      tryAsk: "Příště se zeptejte", notMetYet: "Zatím jste se s ní/ním neseznámili.", betterAction: "Lepší volba", newContact: "Nový kontakt", noteAdded: "Přidáno do poznámek",
      comesBack: "Tohle se později v týdnu vrátí.", remember: "Zapamatujte si", why: "Proč? Otevřít zdroj", nextCard: "Další karta",
      endDay: "Konec dne", seeWeek: "Zobrazit týden", weekDone: "Týden dokončen!", weekFailed: "Ještě ne. Zkuste to znovu a získejte aspoň jednu hvězdu.",
      newBest: "Nový rekord!", compassResult: "Vaše volby a firemní kompas", supported: "podpořeno", missed: "promeškáno",
      metThisWeek: "Koho jste poznali", review: "Stojí za druhý pohled", backToMission: "Zpět na misi", toMap: "Zpět na mapu",
      stepDone: "Krok splněn", followupTag: "Následek", from: "Od", inbox: "Schránka / telefon", factsLearned: "přidáno do poznámek",
      weekdays: "Pondělí,Úterý,Středa,Čtvrtek,Pátek,Sobota,Neděle", loadingWeek: "Míchám karty…"
    }
  });

  const loading = () => show(h("div", { class: "state-panel" }, h("div", { class: "spinner", "aria-hidden": "true" }), h("span", null, t("loadingWeek"))));
  const failed = (err) => show(h("div", { class: "state-panel", role: "alert" }, h("strong", null, err.message),
    h("a", { class: "btn", href: "#/journey" }, t("toMap"))));

  function avatar(person, size = "") {
    if (!person) return h("span", { class: `avatar avatar-me ${size}`, "aria-hidden": "true" }, "🙋");
    return h("span", { class: `avatar ${size}`, style: `background:${person.color || "#e6f8ed"}`, "aria-hidden": "true" }, person.initials || "?");
  }

  function sourceLinks(docs) {
    if (!docs || !docs.length) return null;
    return h("div", { class: "play-sources" }, docs.map((doc) =>
      h("a", { class: "source", href: doc.media_url, target: "_blank", rel: "noopener" },
        h("span", { class: "fmt" }, doc.file_format || "DOC"), h("span", { style: "flex:1" }, doc.title),
        h("span", { "aria-hidden": "true" }, "↗"), h("span", { class: "sr-only" }, ` (${t("why")})`))));
  }

  // ------------------------------------------------------------------ My people
  const P = { data: null, query: "", open: new Set() };

  VIEWS.people = async () => {
    if (!P.data) loading();
    try { P.data = await api("GET", "/api/people"); } catch (err) { return failed(err); }
    renderPeople();
  };

  function renderPeople() {
    const data = P.data;
    const met = data.people.filter((p) => p.status !== "not_met").length;
    const searchInput = h("input", { class: "input", type: "search", placeholder: t("search"), "aria-label": t("search"),
      value: P.query, oninput: (event) => { P.query = event.target.value; renderList(); } });
    const list = h("div", { class: "people-groups" });

    function renderList() {
      const q = P.query.trim().toLowerCase();
      const matches = (p) => !q || [p.name, tx(p.role), tx(p.helps), p.note].join(" ").toLowerCase().includes(q);
      const sections = data.groups.map((group) => {
        const people = data.people.filter((p) => p.group === group.id && matches(p));
        if (!people.length) return null;
        return h("section", { class: "people-group", "aria-labelledby": `group-${group.id}` },
          h("h2", { id: `group-${group.id}`, class: "card-title" }, tx(group.title), " ", h("span", { class: "muted" }, `· ${people.length}`)),
          h("div", { class: "people-grid" }, people.map(personCard)));
      }).filter(Boolean);
      list.replaceChildren(...(sections.length ? sections : [h("p", { class: "muted" }, t("noMatch"))]));
    }

    const compass = data.company && data.company.mission ? h("section", { class: "card compass-card" },
      h("p", { class: "eyebrow" }, t("compass")),
      h("p", { class: "compass-mission" }, "“", tx(data.company.mission), "”"),
      h("div", { class: "compass-values" }, (data.company.values || []).map((v) => h("span", { class: "tag" }, tx(v)))),
      h("div", { class: "compass-pillars" }, (data.company.pillars || []).map((p) => h("span", { class: "pillar-chip" }, h("span", { "aria-hidden": "true" }, p.icon), " ", tx(p.title))))) : null;

    show(h("div", { class: "people-page" },
      h("header", { class: "people-head" },
        h("div", null, h("h1", null, t("peopleTitle")), h("p", { class: "muted" }, t("peopleLead"))),
        h("div", { class: "people-count", "aria-label": `${met} / ${data.people.length} ${t("metCount")}` },
          h("strong", null, String(met)), h("span", null, ` / ${data.people.length} ${t("metCount")}`))),
      h("div", { class: "people-tools" }, searchInput,
        met < data.people.length ? h("a", { class: "btn btn-secondary btn-small", href: "#/week/week-1" }, "🎴 ", t("playToMeet")) : null),
      compass, list));
    renderList();
  }

  function personCard(person) {
    const isMet = person.status !== "not_met";
    const status = h("span", { class: `status-chip status-${person.status}` }, t("status" + person.status[0].toUpperCase() + person.status.slice(1)));
    const note = h("textarea", { class: "input", placeholder: t("notePh"), "aria-label": `${t("yourNote")}: ${person.name}`, maxlength: "2000" });
    note.value = person.note || "";
    const saved = h("span", { class: "muted", role: "status" });
    const select = h("select", { class: "input", "aria-label": `${t("markStatus")}: ${person.name}`, onchange: (event) => save({ status: event.target.value }) },
      ["not_met", "met", "one_to_one"].map((s) => h("option", { value: s, selected: s === person.status }, t("status" + s[0].toUpperCase() + s.slice(1)))));

    async function save(changes) {
      try {
        P.data = await api("PUT", `/api/people/${encodeURIComponent(person.id)}`, changes);
        if ("note" in changes) { toast(t("noteSaved")); }
        P.open.add(person.id);
        const y = window.scrollY;
        renderPeople();
        window.scrollTo(0, y);
      } catch (err) { saved.textContent = err.message; }
    }

    const details = h("details", { class: "person-details", open: P.open.has(person.id),
      ontoggle: (event) => { if (event.target.open) P.open.add(person.id); else P.open.delete(person.id); } },
      h("summary", null, t("notesAndFacts"), person.facts.length ? ` · ${person.facts.length}` : "", person.note ? " · ✎" : ""),
      h("div", { class: "stack" },
        h("div", null, h("p", { class: "field-label" }, t("learned")),
          person.facts.length ? h("ul", { class: "fact-list" }, person.facts.map((f) => h("li", null, tx(f)))) : h("p", { class: "muted" }, t("noFacts"))),
        h("label", { class: "field-label" }, t("yourNote"), note),
        h("div", { class: "btn-row" }, h("button", { class: "btn btn-small", type: "button", "aria-label": `${t("saveNote")}: ${person.name}`, onclick: () => save({ note: note.value }) }, t("saveNote")),
          h("label", { class: "status-select" }, h("span", { class: "sr-only" }, t("markStatus")), select)), saved));

    return h("article", { class: `person-card ${isMet ? "met" : "not-met"}` },
      h("div", { class: "person-top" }, avatar(person, "avatar-lg"),
        h("div", { class: "person-id" }, h("h3", null, person.name), h("p", { class: "muted" }, tx(person.role))), status),
      h("dl", { class: "person-facts" },
        h("dt", null, t("canHelp")), h("dd", null, tx(person.helps)),
        h("dt", null, t("where")), h("dd", null, tx(person.where))),
      h("p", { class: "person-about" }, isMet || person.known ? tx(person.about) : t("meetToLearn")),
      details);
  }

  // ------------------------------------------------------------------ Week game
  const W = { id: null, mission: null, view: null, pick: { person: undefined, action: null }, outcome: null,
    playing: false, showRecap: false, lastPerson: null, journeyOutcome: null, busy: false };

  VIEWS.week = async (arg) => {
    const [id, query] = String(arg || "").split("?");
    const mission = new URLSearchParams(query || "").get("m");
    if (W.id !== id) Object.assign(W, { id, view: null, outcome: null, playing: false, showRecap: false, journeyOutcome: null, pick: { person: undefined, action: null } });
    if (mission) W.mission = mission;
    if (!W.view) {
      loading();
      try { W.view = await api("GET", `/api/weeks/${encodeURIComponent(id)}`); } catch (err) { return failed(err); }
    }
    renderWeek();
  };

  const weekday = (index) => t("weekdays").split(",")[index % 7];
  const stars = (n) => h("span", { class: "stars-line", "aria-label": `${n}/3` }, "★".repeat(n), h("span", { class: "star-off" }, "☆".repeat(3 - n)));

  function renderWeek() {
    const v = W.view;
    if (W.outcome) return renderOutcome();
    if (v.recap && W.showRecap) return renderRecap();
    if (v.card && W.playing) return renderCard();
    return renderIntro();
  }

  async function startWeek() {
    if (W.busy) return;
    W.busy = true;
    try {
      W.view = await api("POST", `/api/weeks/${encodeURIComponent(W.id)}/start`);
      Object.assign(W, { outcome: null, playing: true, showRecap: false, journeyOutcome: null, pick: { person: undefined, action: null } });
      renderWeek(); window.scrollTo(0, 0);
    } catch (err) { toast(err.message); } finally { W.busy = false; }
  }

  function renderIntro() {
    const v = W.view;
    const inProgress = v.run && !v.run.finished && v.card;
    const company = v.company || {};
    show(h("div", { class: "week-page" },
      h("section", { class: "card week-intro" },
        h("p", { class: "eyebrow" }, "🎴 ", t("weekCrumb")),
        h("h1", null, tx(v.week.title)),
        h("p", { class: "lead" }, tx(v.week.intro)),
        h("h2", { class: "card-title" }, t("weekIntroTitle")),
        h("ol", { class: "how-list" }, ["weekHow1", "weekHow2", "weekHow3", "weekHow4"].map((k) => h("li", null, t(k)))),
        company.mission ? h("div", { class: "compass-strip" }, h("strong", null, t("compass"), ": "), "“", tx(company.mission), "” ",
          (company.pillars || []).map((p) => h("span", { class: "pillar-chip" }, h("span", { "aria-hidden": "true" }, p.icon), " ", tx(p.title)))) : null,
        v.best ? h("p", null, t("weekBest"), ": ", stars(v.best.stars), ` · ${v.best.percent} %`) : null,
        h("div", { class: "btn-row" },
          inProgress ? h("button", { class: "btn", type: "button", onclick: () => { W.playing = true; renderCard(); window.scrollTo(0, 0); } }, "▶ ", t("continueWeek")) : null,
          h("button", { class: inProgress ? "btn btn-secondary" : "btn", type: "button", onclick: startWeek }, inProgress ? t("restartWeek") : `▶ ${t("startWeek")}`),
          backButton())),
      h("section", { class: "card deck-preview" }, h("h2", { class: "card-title" }, t("peopleTitle"), " · ", String(v.deck.length)),
        h("div", { class: "deck-row" }, v.deck.map((p) => h("span", { class: "deck-person", title: `${p.name} – ${tx(p.role)}` }, avatar(p), h("span", null, p.name.split(" ")[0])))),
        h("a", { class: "btn btn-secondary btn-small", href: "#/people" }, t("peopleTitle"), " →"))));
  }

  function backButton() {
    return W.mission ? h("a", { class: "btn btn-secondary", href: `#/mission/${encodeURIComponent(W.mission)}` }, t("backToMission"))
      : h("a", { class: "btn btn-secondary", href: "#/journey" }, t("toMap"));
  }

  function hud(run) {
    return h("div", { class: "week-hud" },
      h("ol", { class: "day-dots", "aria-label": `${t("day")} ${run.day + 1} / ${run.days_total}` },
        Array.from({ length: run.days_total }, (_, i) => h("li", { class: i < run.day ? "done" : i === run.day ? "now" : "" },
          h("span", { class: "sr-only" }, weekday(i)), h("span", { "aria-hidden": "true" }, weekday(i).slice(0, 2))))),
      h("div", { class: "trust-meter" }, h("span", null, "🤝 ", t("trust")),
        h("span", { class: "meter", role: "meter", "aria-label": t("trust"), "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(run.trust) },
          h("span", { style: `width:${run.trust}%` })), h("b", null, String(run.trust))),
      h("span", { class: "score-pill" }, "⭐ ", `${run.score}/${run.max || 0}`));
  }

  function cardHeader(card) {
    const from = card.from;
    return h("div", { class: "play-card-head" },
      from ? avatar(from) : h("span", { class: "avatar avatar-me", "aria-hidden": "true" }, "📨"),
      h("div", { class: "grow" }, h("strong", null, from ? from.name : t("inbox")), from ? h("span", { class: "muted" }, " · ", tx(from.role)) : null),
      card.followup ? h("span", { class: "tag tag-warn" }, "↪ ", t("followupTag")) : null,
      card.pillar ? h("span", { class: "pillar-chip", title: t("compass") }, h("span", { "aria-hidden": "true" }, card.pillar.icon), " ", tx(card.pillar.title)) : null);
  }

  function renderCard() {
    const v = W.view;
    const { run, card } = v;
    const pick = W.pick;
    const error = h("p", { class: "error-text", role: "alert" });
    const choose = (key, value) => { pick[key] = value; renderCard(); };

    const who = h("fieldset", { class: "play-step" }, h("legend", null, "1. ", t("whoQ")),
      h("div", { class: "who-row" },
        h("button", { class: "who", type: "button", "aria-pressed": String(pick.person === null), onclick: () => choose("person", null) },
          avatar(null), h("span", null, t("nobody"))),
        v.deck.map((p) => h("button", { class: "who", type: "button", "aria-pressed": String(pick.person === p.id), title: tx(p.role),
          onclick: () => choose("person", p.id) }, avatar(p), h("span", null, p.name.split(" ")[0], h("small", null, tx(p.role)))))));

    const what = h("fieldset", { class: "play-step" }, h("legend", null, "2. ", t("whatQ")),
      h("div", { class: "options" }, card.actions.map((a) => h("button", { class: "option", type: "button", "aria-pressed": String(pick.action === a.id),
        onclick: () => choose("action", a.id) }, tx(a.text)))));

    const ready = pick.person !== undefined && pick.action;
    const play = h("button", { class: "btn", type: "button", "aria-disabled": String(!ready), onclick: async () => {
      if (!ready) { error.textContent = t("pickBoth"); return; }
      if (W.busy) return;
      W.busy = true; play.disabled = true;
      try {
        const res = await api("POST", `/api/weeks/${encodeURIComponent(W.id)}/play`, { person: pick.person, action: pick.action });
        W.outcome = res.outcome; W.view = res.view; W.journeyOutcome = res.journeys && res.journeys[S.journeyId];
        W.lastPerson = pick.person;
        W.pick = { person: undefined, action: null };
        if (W.journeyOutcome) { await L.refreshSummary().catch(() => null); }
        renderOutcome(); window.scrollTo(0, 0);
      } catch (err) { error.textContent = err.message; play.disabled = false; }
      finally { W.busy = false; }
    } }, t("playCard"));

    show(h("div", { class: "week-page" }, hud(run),
      h("article", { class: "card play-card" },
        h("p", { class: "eyebrow" }, `${weekday(run.day)} · ${t("card")} ${run.slot + 1}/${run.cards_today}`),
        cardHeader(card),
        h("p", { class: "play-text" }, tx(card.text)),
        who, what, error, h("div", { class: "btn-row" }, play))));
  }

  function renderOutcome() {
    const o = W.outcome;
    const v = W.view;
    const good = o.points >= 2;
    const nextLabel = o.finished ? t("seeWeek") : o.day_ended ? `${t("endDay")} → ${weekday(v.run.day)}` : t("nextCard");
    const parts = [
      h("div", { class: `outcome-score ${good ? "good" : "bad"}` },
        h("strong", null, `+${o.points}`), h("span", null, ` / ${o.max_points} ${t("points")}`),
        o.trust_change ? h("span", { class: "trust-change" }, ` · 🤝 ${o.trust_change > 0 ? "+" : ""}${o.trust_change}`) : null),
      h("p", { class: "outcome-result" }, tx(o.result)),
    ];
    if (o.reply) {
      const person = v.deck.find((p) => W.lastPerson === p.id);
      parts.push(h("blockquote", { class: "reply" }, person ? avatar(person) : null, h("span", null, `“${tx(o.reply)}”`)));
    }
    if (o.right_person) parts.push(h("p", { class: "outcome-ok" }, "✅ ", o.self_was_right ? t("yoursToHandle") : t("rightPerson")));
    if (o.hint) parts.push(h("p", { class: "outcome-hint" }, "💡 ", t("tryAsk"), " ", h("strong", null, o.hint.person.name), ` (${tx(o.hint.person.role)})`,
      o.hint.in_deck ? "" : ` – ${t("notMetYet")}`));
    if (o.best_action) parts.push(h("p", { class: "outcome-hint" }, "🎯 ", t("betterAction"), ": ", h("em", null, tx(o.best_action))));
    if (o.fact_learned) parts.push(h("p", { class: "outcome-note" }, "📓 ", t("noteAdded"), ": ", tx(o.fact_learned)));
    if (o.met && o.met.length) parts.push(h("div", { class: "outcome-met" }, o.met.map((p) => h("span", { class: "met-chip" }, avatar(p), h("span", null, `${t("newContact")}: `, h("strong", null, p.name), ` · ${tx(p.role)}`)))));
    if (o.followup_coming) parts.push(h("p", { class: "outcome-warn" }, "↪ ", t("comesBack")));
    parts.push(h("div", { class: "lesson" }, h("strong", null, "🧭 ", t("remember"), ": "), tx(o.lesson)), sourceLinks(o.sources));

    show(h("div", { class: "week-page" }, v.run ? hud(v.run) : null,
      h("article", { class: "card play-card outcome", "aria-live": "polite" }, parts,
        h("div", { class: "btn-row" }, h("button", { class: "btn", type: "button", onclick: () => {
          W.outcome = null;
          if (o.finished) { W.showRecap = true; W.playing = false; }
          renderWeek(); window.scrollTo(0, 0);
        } }, nextLabel, " →")))));
  }

  function renderRecap() {
    const r = W.view.recap;
    const jo = W.journeyOutcome;
    show(h("div", { class: "week-page" },
      h("section", { class: `card recap ${r.passed ? "passed" : ""}` },
        h("p", { class: "eyebrow" }, "🎴 ", tx(W.view.week.title)),
        h("h1", null, r.passed ? t("weekDone") : t("weekFailed")),
        h("div", { class: "recap-stars" }, stars(r.stars)),
        h("p", { class: "recap-line" }, `${r.score}/${r.max} ${t("points")} (${r.percent} %) · 🤝 ${t("trust")} ${r.trust} (${r.trust_change >= 0 ? "+" : ""}${r.trust_change}) · 📓 ${r.facts} ${t("factsLearned")}`),
        jo ? h("p", { class: "tag tag-green" }, "✓ ", t("stepDone"), jo.xp_gained ? ` · +${jo.xp_gained} XP` : "") : null,
        h("div", { class: "btn-row" },
          h("button", { class: "btn", type: "button", onclick: startWeek }, "↺ ", t("playAgain")),
          backButton(), h("a", { class: "btn btn-secondary", href: "#/people" }, t("peopleTitle")))),
      r.pillars.length ? h("section", { class: "card" }, h("h2", { class: "card-title" }, t("compassResult")),
        h("div", { class: "pillar-results" }, r.pillars.map((p) => h("div", { class: "pillar-result" },
          h("span", { class: "pillar-icon", "aria-hidden": "true" }, p.icon), h("strong", null, tx(p.title)),
          h("span", { class: "good" }, `✓ ${p.good} ${t("supported")}`), h("span", { class: "missed" }, `✗ ${p.missed} ${t("missed")}`))))) : null,
      r.met.length ? h("section", { class: "card" }, h("h2", { class: "card-title" }, t("metThisWeek")),
        h("div", { class: "deck-row" }, r.met.map((p) => h("span", { class: "deck-person" }, avatar(p), h("span", null, p.name))))) : null,
      r.review.length ? h("section", { class: "card" }, h("h2", { class: "card-title" }, t("review")),
        h("ul", { class: "review-list" }, r.review.map((item) => h("li", null, h("p", { class: "muted" }, tx(item.text)),
          h("p", null, "🧭 ", tx(item.lesson)), sourceLinks(item.sources))))) : null));
  }

})();
