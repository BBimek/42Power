// "My people" directory, the week card game and the "Who do you call?" speed round.
// Uses the small API that journey.js exposes (window.LeaderHub).
// Content: config/game (people, company compass, weeks). Synthetic people and contact details only.
(() => {
  "use strict";
  const L = window.LeaderHub;
  if (!L) return;
  const { S, h, t, tx, api, toast, show, VIEWS } = L;

  L.addText({
    en: {
      peopleTitle: "My people", peopleLead: "Your manager, your team and the contacts you will need. Meet them in the week game; your notes are private.",
      metCount: "met", search: "Search people, rooms or topics", statusNot_met: "Not met yet", statusMet: "Met", statusOne_to_one: "Had a 1:1",
      askAbout: "Ask about", room: "Room", call: "Call", email: "Email", atWork: "At work", until: "until", offNow: "Not at work", back: "back",
      today: "today", hoursNote: "Presence is based on working hours.",
      yourNote: "Your notes", notePh: "e.g. Prefers Teams for urgent things. Wants to grow into quality.", saveNote: "Save",
      noteSaved: "Note saved.", markStatus: "Status", noMatch: "Nobody matches your search.", playToMeet: "Play the week game",
      metYou: "Marked by you", compass: "Company compass",
      playTitle: "Games", playLead: "Learn by playing: live through real weeks as a new team leader, learn who to call and drive through 130 years of Škoda history.",
      speedTitle: "Who do you call?", speedLead: "10 seconds per question. Learn who helps with what, fast.", speedStart: "Start the speed round",
      speedQ: "Who do you call about", speedNext: "Next", speedDone: "Speed round done!", speedScore: "points", speedCorrect: "correct",
      speedBest: "Your best", speedAgain: "Play again", timeUp: "Time's up!", speedFew: "Meet a few more people in the week game first.",
      notPlayed: "Not played yet", played: "Played", playNow: "Play", howTitle: "How it works",
      how1: "Situations land in your inbox, a few per day.", how2: "Involve the right person: they help and you meet new contacts.",
      how3: "Choose what you do. Bad calls come back later in the week.", how4: "Perfect cards in a row build a 🔥 streak. One ⭐ completes the step.",
      startWeek: "Start Monday", continueWeek: "Continue", restartWeek: "Start over", day: "Day", card: "Card", trust: "Team trust", score: "Score",
      whoQ: "Who do you involve?", nobody: "Nobody, I'll handle it", whatQ: "What do you do?", playCard: "Play this card",
      pickBoth: "Pick a person (or nobody) and an action.", points: "points", rightPerson: "Right person", yoursToHandle: "Yours to handle",
      tryAsk: "Next time ask", notMetYet: "not met yet", betterAction: "The better call", newContact: "New contact",
      comesBack: "This will come back later in the week.", remember: "Remember", why: "Why? Open the source", nextCard: "Next card",
      verdict3: "Perfect call!", verdict2: "Good call", verdict1: "Hmm, not quite", verdict0: "Ouch",
      inARow: "in a row", typing: "is typing…",
      dayOver: "is over", startDay: "Start", todayPoints: "Points today", perfectToday: "Perfect cards",
      seeWeek: "See your week", weekDone: "Week complete!", weekFailed: "Not quite yet. Try again for at least one star.",
      compassResult: "Your choices and the company compass", supported: "good", missed: "missed", bestStreak: "Best streak",
      perfectCards: "Perfect cards", metThisWeek: "People you met", review: "Worth a second look", backToMission: "Back to the mission",
      toMap: "Back to the map", toGames: "All games", stepDone: "Step completed", followupTag: "It's back", inbox: "Inbox",
      weekdays: "Monday,Tuesday,Wednesday,Thursday,Friday,Saturday,Sunday", loadingWeek: "Shuffling the cards…", bonusRound: "Bonus: speed round",
      addPeople: "Add people", searchCompany: "Search the company: name, team, topic", directoryLead: "People from across the company. Add the ones you work with.",
      add: "Add", added: "Added", contactAdded: "added to My people", removeContact: "Remove from My people", contactRemoved: "Contact removed.",
      edit: "Edit", done: "Done", editTopics: "Edit topics", addTopic: "Add topic", removeTopic: "Remove topic", resetTopics: "Reset to default topics",
      topicPh: "e.g. Night shifts", noTopics: "No topics yet.", addNote: "Add a note", editNote: "Edit note", cancel: "Cancel", close: "Close",
      newBest: "New best!", speedWrong: "Not this time. The right person:", speedFinish: "See the result", metWeek: "Met in week"
    },
    cs: {
      peopleTitle: "Moji lidé", peopleLead: "Vaše nadřízená, váš tým a kontakty, které budete potřebovat. Poznáte je ve hře týdne; poznámky jsou soukromé.",
      metCount: "poznáno", search: "Hledat lidi, místnosti nebo témata", statusNot_met: "Zatím nepoznáno", statusMet: "Poznáno", statusOne_to_one: "Proběhlo 1:1",
      askAbout: "Obraťte se kvůli", room: "Místnost", call: "Volat", email: "E-mail", atWork: "V práci", until: "do", offNow: "Mimo práci", back: "zpět",
      today: "dnes", hoursNote: "Přítomnost vychází z pracovní doby.",
      yourNote: "Vaše poznámky", notePh: "např. Na urgentní věci preferuje Teams. Chce se rozvíjet v kvalitě.", saveNote: "Uložit",
      noteSaved: "Poznámka uložena.", markStatus: "Stav", noMatch: "Hledání neodpovídá nikdo.", playToMeet: "Zahrát hru týdne",
      metYou: "Označeno vámi", compass: "Firemní kompas",
      playTitle: "Hry", playLead: "Učte se hrou: prožijte skutečné týdny nového vedoucího týmu, zjistěte, komu volat, a projeďte 130 let historie Škody.",
      speedTitle: "Komu zavoláte?", speedLead: "10 sekund na otázku. Rychle se naučte, kdo s čím pomáhá.", speedStart: "Spustit rychlé kolo",
      speedQ: "Komu zavoláte kvůli", speedNext: "Další", speedDone: "Rychlé kolo hotovo!", speedScore: "bodů", speedCorrect: "správně",
      speedBest: "Váš rekord", speedAgain: "Hrát znovu", timeUp: "Čas vypršel!", speedFew: "Nejdřív poznejte ve hře týdne pár dalších lidí.",
      notPlayed: "Zatím nehráno", played: "Hráno", playNow: "Hrát", howTitle: "Jak se hraje",
      how1: "Situace vám přicházejí do schránky, několik denně.", how2: "Zapojte správného člověka: pomůže vám a poznáte nové kontakty.",
      how3: "Vyberte, co uděláte. Špatná rozhodnutí se později v týdnu vrátí.", how4: "Perfektní karty za sebou tvoří 🔥 sérii. Jedna ⭐ splní krok.",
      startWeek: "Začít pondělím", continueWeek: "Pokračovat", restartWeek: "Začít znovu", day: "Den", card: "Karta", trust: "Důvěra týmu", score: "Skóre",
      whoQ: "Koho zapojíte?", nobody: "Nikoho, vyřeším to sám", whatQ: "Co uděláte?", playCard: "Zahrát kartu",
      pickBoth: "Vyberte člověka (nebo nikoho) a akci.", points: "bodů", rightPerson: "Správný člověk", yoursToHandle: "Tohle bylo na vás",
      tryAsk: "Příště se zeptejte", notMetYet: "zatím nepoznáno", betterAction: "Lepší volba", newContact: "Nový kontakt",
      comesBack: "Tohle se později v týdnu vrátí.", remember: "Zapamatujte si", why: "Proč? Otevřít zdroj", nextCard: "Další karta",
      verdict3: "Perfektní!", verdict2: "Dobrá volba", verdict1: "Hmm, ne úplně", verdict0: "Au",
      inARow: "za sebou", typing: "píše…",
      dayOver: "je za námi", startDay: "Začít", todayPoints: "Body za den", perfectToday: "Perfektní karty",
      seeWeek: "Zobrazit týden", weekDone: "Týden dokončen!", weekFailed: "Ještě ne. Zkuste to znovu a získejte aspoň jednu hvězdu.",
      compassResult: "Vaše volby a firemní kompas", supported: "dobře", missed: "vedle", bestStreak: "Nejdelší série",
      perfectCards: "Perfektní karty", metThisWeek: "Koho jste poznali", review: "Stojí za druhý pohled", backToMission: "Zpět na misi",
      toMap: "Zpět na mapu", toGames: "Všechny hry", stepDone: "Krok splněn", followupTag: "Je to zpět", inbox: "Schránka",
      weekdays: "Pondělí,Úterý,Středa,Čtvrtek,Pátek,Sobota,Neděle", loadingWeek: "Míchám karty…", bonusRound: "Bonus: rychlé kolo",
      addPeople: "Přidat lidi", searchCompany: "Hledat ve firmě: jméno, tým, téma", directoryLead: "Lidé z celé firmy. Přidejte si ty, se kterými pracujete.",
      add: "Přidat", added: "Přidáno", contactAdded: "přidáno do Mých lidí", removeContact: "Odebrat z Mých lidí", contactRemoved: "Kontakt odebrán.",
      edit: "Upravit", done: "Hotovo", editTopics: "Upravit témata", addTopic: "Přidat téma", removeTopic: "Odebrat téma", resetTopics: "Obnovit výchozí témata",
      topicPh: "např. Noční směny", noTopics: "Zatím žádná témata.", addNote: "Přidat poznámku", editNote: "Upravit poznámku", cancel: "Zrušit", close: "Zavřít",
      newBest: "Nový rekord!", speedWrong: "Tentokrát ne. Správně je:", speedFinish: "Zobrazit výsledek", metWeek: "Poznáno v týdnu"
    }
  });

  const reducedMotion = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const loading = () => show(h("div", { class: "state-panel" }, h("div", { class: "spinner", "aria-hidden": "true" }), h("span", null, t("loadingWeek"))));
  const failed = (err) => show(h("div", { class: "state-panel", role: "alert" }, h("strong", null, err.message),
    h("a", { class: "btn", href: "#/journey" }, t("toMap"))));
  const weekday = (index) => t("weekdays").split(",")[((index % 7) + 7) % 7];
  const stars = (n) => h("span", { class: "stars-line", "aria-label": `${n}/3` }, "★".repeat(n), h("span", { class: "star-off" }, "☆".repeat(3 - n)));
  const shuffle = (list) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  function avatar(person, size = "", presence = null) {
    if (!person) return h("span", { class: `avatar avatar-me ${size}`, "aria-hidden": "true" }, "🙋");
    return h("span", { class: `avatar ${size}`, style: `background:${person.color || "#e6f8ed"}`, "aria-hidden": "true" }, person.initials || "?",
      presence ? h("span", { class: `presence-dot ${presence.in ? "in" : "out"}` }) : null);
  }

  function sourceLinks(docs) {
    if (!docs || !docs.length) return null;
    return h("div", { class: "play-sources" }, docs.map((doc) =>
      h("a", { class: "source", href: doc.media_url, target: "_blank", rel: "noopener" },
        h("span", { class: "fmt" }, doc.file_format || "DOC"), h("span", { style: "flex:1" }, doc.title),
        h("span", { "aria-hidden": "true" }, "↗"), h("span", { class: "sr-only" }, ` (${t("why")})`))));
  }

  // A small burst of confetti for perfect moves. Skipped when the user prefers reduced motion.
  function confetti(host) {
    if (reducedMotion()) return;
    const colors = ["#78FAAE", "#0E3A2F", "#F6C344", "#4BA82E", "#E8F5EE"];
    const box = h("div", { class: "confetti", "aria-hidden": "true" });
    for (let i = 0; i < 28; i += 1) {
      box.append(h("i", { style: `left:${Math.random() * 100}%;background:${colors[i % colors.length]};animation-delay:${Math.random() * 0.25}s;--dx:${(Math.random() - 0.5) * 120}px;--rot:${Math.random() * 720}deg` }));
    }
    host.append(box);
    setTimeout(() => box.remove(), 1800);
  }

  function countUp(node, to) {
    if (reducedMotion() || to <= 0) { node.textContent = `+${to}`; return; }
    let n = 0;
    node.textContent = "+0";
    const step = () => { n += 1; node.textContent = `+${n}`; if (n < to) setTimeout(step, 160); };
    setTimeout(step, 200);
  }

  // ------------------------------------------------------------------ presence (from working hours, Prague time)
  function pragueNow() {
    const parts = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Prague", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(new Date()).reduce((acc, part) => { acc[part.type] = part.value; return acc; }, {});
    const day = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(parts.weekday) + 1;
    return { day, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
  }
  const toMinutes = (hhmm) => { const [a, b] = String(hhmm).split(":").map(Number); return a * 60 + b; };

  function presence(person, now = pragueNow()) {
    const hours = person.hours;
    if (!hours || !hours.days) return null;
    const from = toMinutes(hours.from), to = toMinutes(hours.to);
    if (hours.days.includes(now.day) && now.minutes >= from && now.minutes < to) return { in: true, text: `${t("atWork")} · ${t("until")} ${hours.to}` };
    for (let i = 0; i < 8; i += 1) {
      const day = ((now.day - 1 + i) % 7) + 1;
      if (!hours.days.includes(day) || (i === 0 && now.minutes >= from)) continue;
      const when = i === 0 ? t("today") : weekday(day - 1).slice(0, 3).toLowerCase();
      return { in: false, text: `${t("offNow")} · ${t("back")} ${when} ${hours.from}` };
    }
    return { in: false, text: t("offNow") };
  }

  // ------------------------------------------------------------------ My people
  const P = { data: null, query: "", editNote: new Set(), editTopics: new Set() };

  // The topics a person is asked about: your own list if you changed it, else the default one.
  const topicsOf = (p) => (Array.isArray(p.topics) ? p.topics : (p.ask_about || []).map(tx));

  async function loadPeople() {
    P.data = await api("GET", "/api/people");
    return P.data;
  }

  VIEWS.people = async () => {
    if (!P.data) loading();
    try { await loadPeople(); } catch (err) { return failed(err); }
    renderPeople();
  };

  // Re-render without losing the scroll position; optionally put focus back on an element by id.
  function rerender(focusId) {
    const y = window.scrollY;
    renderPeople();
    window.scrollTo(0, y);
    if (focusId) { const el = document.getElementById(focusId); if (el) el.focus({ preventScroll: true }); }
  }

  async function savePerson(person, changes, focusId) {
    P.data = await api("PUT", `/api/people/${encodeURIComponent(person.id)}`, changes);
    rerender(focusId);
  }

  function renderPeople() {
    const data = P.data;
    const met = data.people.filter((p) => p.status !== "not_met").length;
    const searchInput = h("input", { class: "input", type: "search", placeholder: t("search"), "aria-label": t("search"),
      value: P.query, oninput: (event) => { P.query = event.target.value; renderList(); } });
    const list = h("div", { class: "people-groups" });

    function renderList() {
      const q = P.query.trim().toLowerCase();
      const matches = (p) => !q || [p.name, tx(p.role), tx(p.helps), tx(p.where), tx(p.department), topicsOf(p).join(" "), p.note]
        .join(" ").toLowerCase().includes(q);
      const sections = data.groups.map((group) => {
        const people = data.people.filter((p) => p.group === group.id && matches(p));
        if (!people.length) return null;
        return h("section", { class: "people-group", "aria-labelledby": `group-${group.id}` },
          h("h2", { id: `group-${group.id}`, class: "card-title" }, tx(group.title), " ", h("span", { class: "muted" }, `· ${people.length}`)),
          h("div", { class: "people-grid" }, people.map(personCard)));
      }).filter(Boolean);
      list.replaceChildren(...(sections.length ? sections : [h("p", { class: "muted" }, t("noMatch"))]));
    }

    show(h("div", { class: "people-page" },
      h("header", { class: "people-head" },
        h("div", null, h("h1", null, t("peopleTitle")), h("p", { class: "muted" }, t("peopleLead"))),
        h("div", { class: "people-count", "aria-label": `${met} / ${data.people.length} ${t("metCount")}` },
          h("strong", null, String(met)), h("span", null, ` / ${data.people.length} ${t("metCount")}`))),
      h("div", { class: "people-tools" }, searchInput,
        h("button", { class: "btn btn-small", type: "button", onclick: openDirectory }, "＋ ", t("addPeople")),
        h("a", { class: "btn btn-secondary btn-small", href: "#/play" }, "🎴 ", t("playToMeet")),
        h("a", { class: "btn btn-secondary btn-small", href: "#/speed" }, "⚡ ", t("speedTitle"))),
      list,
      h("p", { class: "muted small-print" }, t("hoursNote"))));
    renderList();
  }

  // Topics: chips you can remove, a field to add one, and "reset" back to the default list.
  function topicBlock(person) {
    const topics = topicsOf(person);
    const editing = P.editTopics.has(person.id);
    const base = `topics-${person.id}`;
    const save = (list, focusId) => savePerson(person, { topics: list }, focusId).catch((err) => toast(err.message));
    const head = h("div", { class: "ask-head" }, h("span", { class: "field-label" }, t("askAbout")),
      h("button", { class: "link-btn", type: "button", id: `${base}-toggle`, "aria-expanded": String(editing),
        "aria-label": `${editing ? t("done") : t("editTopics")}: ${person.name}`,
        onclick: () => { if (editing) P.editTopics.delete(person.id); else P.editTopics.add(person.id); rerender(editing ? `${base}-toggle` : `${base}-input`); } },
        editing ? t("done") : `✎ ${t("edit")}`));
    if (!editing) {
      return h("div", { class: "ask-about" }, head,
        topics.length ? h("div", { class: "topic-chips" }, topics.map((topic) => h("span", { class: "topic-chip" }, topic)))
          : h("p", { class: "muted small-print" }, t("noTopics")));
    }
    const input = h("input", { class: "input input-small", id: `${base}-input`, maxlength: "60", placeholder: t("topicPh"),
      "aria-label": `${t("addTopic")}: ${person.name}` });
    const add = () => { const value = input.value.trim(); if (value) save([...topics, value], `${base}-input`); };
    input.addEventListener("keydown", (event) => { if (event.key === "Enter") { event.preventDefault(); add(); } });
    return h("div", { class: "ask-about editing" }, head,
      h("div", { class: "topic-chips" }, topics.map((topic, i) => h("span", { class: "topic-chip" }, topic,
        h("button", { class: "chip-x", type: "button", "aria-label": `${t("removeTopic")}: ${topic}`,
          onclick: () => save(topics.filter((_, j) => j !== i), `${base}-input`) }, "×")))),
      h("div", { class: "topic-add" }, input, h("button", { class: "btn btn-small btn-secondary", type: "button", onclick: add }, "＋ ", t("addTopic"))),
      Array.isArray(person.topics) && (person.ask_about || []).length
        ? h("button", { class: "link-btn", type: "button", onclick: () => save(null, `${base}-toggle`) }, "↺ ", t("resetTopics")) : null);
  }

  // The note is always visible; "Edit" turns it into a text field in place.
  function noteBlock(person) {
    const base = `note-${person.id}`;
    const editing = P.editNote.has(person.id);
    const status = h("span", { class: "muted", role: "status" });
    if (!editing) {
      const open = () => { P.editNote.add(person.id); rerender(`${base}-text`); };
      return h("div", { class: "note-block" },
        person.note
          ? h("div", { class: "note-view" }, h("p", null, person.note),
            h("button", { class: "link-btn", type: "button", id: `${base}-edit`, "aria-label": `${t("editNote")}: ${person.name}`, onclick: open }, `✎ ${t("edit")}`))
          : h("button", { class: "note-empty", type: "button", id: `${base}-edit`, "aria-label": `${t("addNote")}: ${person.name}`, onclick: open }, "✎ ", t("addNote")));
    }
    const text = h("textarea", { class: "input", id: `${base}-text`, placeholder: t("notePh"), "aria-label": `${t("yourNote")}: ${person.name}`, maxlength: "2000" });
    text.value = person.note || "";
    const select = h("select", { class: "input", "aria-label": `${t("markStatus")}: ${person.name}`,
      onchange: (event) => savePerson(person, { status: event.target.value }, `${base}-text`).catch((err) => { status.textContent = err.message; }) },
      ["not_met", "met", "one_to_one"].map((s) => h("option", { value: s, selected: s === person.status }, t("status" + s[0].toUpperCase() + s.slice(1)))));
    const close = () => { P.editNote.delete(person.id); };
    return h("div", { class: "note-block editing" },
      h("span", { class: "field-label" }, t("yourNote")), text,
      h("div", { class: "btn-row" },
        h("button", { class: "btn btn-small", type: "button", "aria-label": `${t("saveNote")}: ${person.name}`, onclick: async () => {
          try { close(); await savePerson(person, { note: text.value }, `${base}-edit`); toast(t("noteSaved")); } catch (err) { P.editNote.add(person.id); status.textContent = err.message; }
        } }, t("saveNote")),
        h("button", { class: "btn btn-small btn-secondary", type: "button", onclick: () => { close(); rerender(`${base}-edit`); } }, t("cancel")),
        h("label", { class: "status-select" }, h("span", { class: "sr-only" }, t("markStatus")), select)),
      person.added ? h("button", { class: "link-btn danger", type: "button", onclick: () => removeContact(person) }, "✕ ", t("removeContact")) : null,
      status);
  }

  async function removeContact(person) {
    if (!window.confirm(`${t("removeContact")}: ${person.name}?`)) return;
    try {
      P.data = await api("DELETE", `/api/people/${encodeURIComponent(person.id)}`);
      P.editNote.delete(person.id);
      rerender();
      toast(t("contactRemoved"));
    } catch (err) { toast(err.message); }
  }

  function personCard(person) {
    const isMet = person.status !== "not_met";
    const here = presence(person);
    const status = h("span", { class: `status-chip status-${person.status}` }, t("status" + person.status[0].toUpperCase() + person.status.slice(1)));
    return h("article", { class: `person-card ${isMet ? "met" : "not-met"}` },
      h("div", { class: "person-top" }, avatar(person, "avatar-lg", here),
        h("div", { class: "person-id" }, h("h3", null, person.name), h("p", { class: "muted" }, tx(person.role),
          person.department ? ` · ${tx(person.department)}` : "")), status),
      here ? h("p", { class: `presence ${here.in ? "in" : "out"}` }, h("span", { class: "presence-dot", "aria-hidden": "true" }), here.text) : null,
      h("p", { class: "person-room" }, h("span", { "aria-hidden": "true" }, "📍 "), h("span", { class: "sr-only" }, `${t("room")}: `), tx(person.where)),
      topicBlock(person),
      h("div", { class: "contact-row" },
        person.phone ? h("a", { class: "contact-btn", href: `tel:${person.phone.replace(/\s+/g, "")}`, "aria-label": `${t("call")} ${person.name}: ${person.phone}` },
          h("span", { "aria-hidden": "true" }, "📞"), h("span", null, person.phone)) : null,
        person.email ? h("a", { class: "contact-btn", href: `mailto:${person.email}`, "aria-label": `${t("email")} ${person.name}: ${person.email}` },
          h("span", { "aria-hidden": "true" }, "✉"), h("span", null, person.email)) : null),
      noteBlock(person));
  }

  // "Add people": search the company directory and add someone to your contacts.
  async function openDirectory() {
    let entries;
    try { entries = await api("GET", "/api/directory"); } catch (err) { return toast(err.message); }
    const list = h("ul", { class: "directory-list" });
    const search = h("input", { class: "input", type: "search", placeholder: t("searchCompany"), "aria-label": t("searchCompany") });
    const dialog = h("dialog", { class: "directory-dialog", "aria-labelledby": "directoryTitle" },
      h("div", { class: "directory-head" }, h("h2", { id: "directoryTitle" }, t("addPeople")),
        h("button", { class: "link-btn", type: "button", "aria-label": t("close"), onclick: () => dialog.close() }, "✕")),
      h("p", { class: "muted" }, t("directoryLead")), search, list);
    const draw = () => {
      const q = search.value.trim().toLowerCase();
      const rows = entries.filter((e) => !q || [e.name, tx(e.role), tx(e.department), tx(e.where), (e.ask_about || []).map(tx).join(" ")].join(" ").toLowerCase().includes(q));
      list.replaceChildren(...(rows.length ? rows.map((e) => h("li", { class: "directory-row" }, avatar(e),
        h("div", { class: "grow" }, h("strong", null, e.name), h("span", { class: "muted" }, `${tx(e.role)} · ${tx(e.department)}`),
          h("span", { class: "muted small-print" }, "📍 ", tx(e.where))),
        e.added ? h("span", { class: "status-chip status-met" }, "✓ ", t("added"))
          : h("button", { class: "btn btn-small", type: "button", "aria-label": `${t("add")}: ${e.name}`, onclick: async () => {
            try {
              P.data = await api("POST", "/api/people", { id: e.id });
              e.added = true; draw(); rerender(); toast(`${e.name}: ${t("contactAdded")}`);
            } catch (err) { toast(err.message); }
          } }, "＋ ", t("add")))) : [h("li", { class: "muted" }, t("noMatch"))]));
    };
    search.addEventListener("input", draw);
    dialog.addEventListener("close", () => dialog.remove());
    dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
    document.body.append(dialog);
    draw();
    dialog.showModal();
    search.focus();
  }

  L.fx = { confetti, stars };

  // ------------------------------------------------------------------ Game hub
  VIEWS.play = async () => {
    loading();
    let weeks;
    let drive = null;
    let duty = null;
    let academy = null;
    try {
      [weeks, drive, duty, academy] = await Promise.all([api("GET", "/api/weeks"), L.driveProgress ? L.driveProgress().catch(() => null) : null,
        L.dutySummary ? L.dutySummary().catch(() => null) : null, L.academySummary ? L.academySummary().catch(() => null) : null]);
    } catch (err) { return failed(err); }
    const best = speedBest();
    show(h("div", { class: "play-hub" },
      h("header", { class: "people-head" }, h("div", null, h("h1", null, "🎴 ", t("playTitle")), h("p", { class: "muted" }, t("playLead")))),
      h("div", { class: "hub-grid" },
        weeks.map((w, i) => h("a", { class: "hub-tile", href: `#/week/${encodeURIComponent(w.id)}` },
          h("span", { class: "hub-number", "aria-hidden": "true" }, String(i + 1)),
          h("span", { class: "hub-body" }, h("strong", null, tx(w.title)), h("span", { class: "muted" }, tx(w.teaser || w.intro))),
          h("span", { class: "hub-meta" }, w.best ? stars(w.best.stars) : h("span", { class: "muted" }, t("notPlayed")),
            w.plays ? h("span", { class: "muted" }, `${t("played")} ${w.plays}×`) : null),
          h("span", { class: "btn btn-small hub-play", "aria-hidden": "true" }, "▶ ", t("playNow")))),
        h("a", { class: "hub-tile hub-speed", href: "#/speed" },
          h("span", { class: "hub-number", "aria-hidden": "true" }, "⚡"),
          h("span", { class: "hub-body" }, h("strong", null, t("speedTitle")), h("span", { class: "muted" }, t("speedLead"))),
          h("span", { class: "hub-meta" }, best ? h("span", null, `${t("speedBest")}: ${best}`) : h("span", { class: "muted" }, t("notPlayed"))),
          h("span", { class: "btn btn-small hub-play", "aria-hidden": "true" }, "▶ ", t("playNow"))),
        drive ? h("a", { class: "hub-tile hub-drive", href: "#/drive" },
          h("span", { class: "hub-number", "aria-hidden": "true" }, "🚲"),
          h("span", { class: "hub-body" }, h("strong", null, t("driveTitle")), h("span", { class: "muted" }, t("driveLead"))),
          h("span", { class: "hub-meta" },
            drive.earned || drive.plays ? h("span", null, `🏅 ${drive.earned}/${drive.total} ${t("milestones")}`) : h("span", { class: "muted" }, t("notPlayed")),
            drive.best ? h("span", { class: "muted" }, `${t("speedBest")}: ${drive.best.score}`) : null),
          h("span", { class: "btn btn-small hub-play", "aria-hidden": "true" }, "▶ ", t("playNow"))) : null,
        duty ? h("a", { class: "hub-tile hub-duty", href: "#/duty" },
          h("span", { class: "hub-number", "aria-hidden": "true" }, "★"),
          h("span", { class: "hub-body" }, h("strong", null, t("dutyTitle")), h("span", { class: "muted" }, t("dutyLead"))),
          h("span", { class: "hub-meta" },
            duty.played ? h("span", null, `★ ${duty.stars}/${duty.max_stars} ${t("dutyStars")}`) : h("span", { class: "muted" }, t("notPlayed")),
            duty.played ? h("span", { class: "muted" }, `${duty.xp}${duty.xp_goal ? ` / ${duty.xp_goal}` : ""} XP`) : null),
          h("span", { class: "btn btn-small hub-play", "aria-hidden": "true" }, "▶ ", t("playNow"))) : null,
        academy ? h("a", { class: "hub-tile hub-academy", href: "#/academy" },
          h("span", { class: "hub-number", "aria-hidden": "true" }, "🚗"),
          h("span", { class: "hub-body" }, h("strong", null, t("academyTitle")), h("span", { class: "muted" }, t("academyLead"))),
          h("span", { class: "hub-meta" },
            academy.tasks ? h("span", null, `🏆 ${academy.chapters}/${academy.chapters_total} ${t("academyChapters")}`) : h("span", { class: "muted" }, t("notPlayed")),
            academy.tasks ? h("span", { class: "muted" }, `${academy.tasks}/${academy.tasks_total} ${t("academyTasks")}`) : null),
          h("span", { class: "btn btn-small hub-play", "aria-hidden": "true" }, "▶ ", t("playNow"))) : null)));
  };

  // ------------------------------------------------------------------ Week game
  const W = { id: null, mission: null, view: null, pick: { person: undefined, action: null }, outcome: null, splash: null,
    playing: false, showRecap: false, lastPerson: null, journeyOutcome: null, busy: false, typed: null, day: { points: 0, perfect: 0 } };

  VIEWS.week = async (arg) => {
    const [id, query] = String(arg || "").split("?");
    const mission = new URLSearchParams(query || "").get("m");
    if (W.id !== id) Object.assign(W, { id, mission: null, view: null, outcome: null, splash: null, playing: false, showRecap: false, journeyOutcome: null, pick: { person: undefined, action: null } });
    if (mission) W.mission = mission;
    if (!W.view) {
      loading();
      try { W.view = await api("GET", `/api/weeks/${encodeURIComponent(id)}`); } catch (err) { return failed(err); }
    }
    renderWeek();
  };

  function renderWeek() {
    const v = W.view;
    if (W.outcome) return renderOutcome();
    if (W.splash) return renderSplash();
    if (v.recap && W.showRecap) return renderRecap();
    if (v.card && W.playing) return renderCard();
    return renderIntro();
  }

  async function startWeek() {
    if (W.busy) return;
    W.busy = true;
    try {
      W.view = await api("POST", `/api/weeks/${encodeURIComponent(W.id)}/start`);
      Object.assign(W, { outcome: null, splash: null, playing: true, showRecap: false, journeyOutcome: null, typed: null,
        pick: { person: undefined, action: null }, day: { points: 0, perfect: 0 } });
      renderWeek(); window.scrollTo(0, 0);
    } catch (err) { toast(err.message); } finally { W.busy = false; }
  }

  function backButton() {
    return W.mission ? h("a", { class: "btn btn-secondary", href: `#/mission/${encodeURIComponent(W.mission)}` }, t("backToMission"))
      : h("a", { class: "btn btn-secondary", href: "#/play" }, t("toGames"));
  }

  function renderIntro() {
    const v = W.view;
    const inProgress = v.run && !v.run.finished && v.card;
    show(h("div", { class: "week-page" },
      h("section", { class: "card week-intro" },
        h("p", { class: "eyebrow" }, "🎴 ", t("weekCrumb")),
        h("h1", null, tx(v.week.title)),
        h("p", { class: "lead" }, tx(v.week.intro)),
        h("div", { class: "how-grid", "aria-label": t("howTitle") },
          [["📨", "how1"], ["🤝", "how2"], ["↪", "how3"], ["🔥", "how4"]].map(([icon, key]) =>
            h("div", { class: "how-item" }, h("span", { class: "how-icon", "aria-hidden": "true" }, icon), h("span", null, t(key))))),
        v.best ? h("p", null, t("weekBest"), ": ", stars(v.best.stars), ` · ${v.best.percent} %`) : null,
        h("div", { class: "btn-row" },
          inProgress ? h("button", { class: "btn", type: "button", onclick: () => { W.playing = true; renderCard(); window.scrollTo(0, 0); } }, "▶ ", t("continueWeek")) : null,
          h("button", { class: inProgress ? "btn btn-secondary" : "btn", type: "button", onclick: startWeek }, inProgress ? t("restartWeek") : `▶ ${t("startWeek")}`),
          backButton())),
      h("section", { class: "card deck-preview" }, h("h2", { class: "card-title" }, t("peopleTitle"), " · ", String(v.deck.length)),
        h("div", { class: "deck-row" }, v.deck.map((p) => h("span", { class: "deck-person", title: `${p.name} – ${tx(p.role)}` }, avatar(p), h("span", null, p.name.split(" ")[0])))))));
  }

  function hud(run) {
    return h("div", { class: "week-hud" },
      h("ol", { class: "day-dots", "aria-label": `${t("day")} ${run.day + 1} / ${run.days_total}` },
        Array.from({ length: run.days_total }, (_, i) => h("li", { class: i < run.day ? "done" : i === run.day ? "now" : "" },
          h("span", { class: "sr-only" }, weekday(i)), h("span", { "aria-hidden": "true" }, weekday(i).slice(0, 2))))),
      h("div", { class: "trust-meter" }, h("span", null, "🤝 ", t("trust")),
        h("span", { class: "meter", role: "meter", "aria-label": t("trust"), "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(run.trust) },
          h("span", { style: `width:${run.trust}%` })), h("b", null, String(run.trust))),
      run.streak >= 2 ? h("span", { class: "streak-pill" }, `🔥 ${run.streak}`) : null,
      h("span", { class: "score-pill" }, "⭐ ", `${run.score}/${run.max || 0}`));
  }

  // Situation as a chat message. The first time a card is shown, a short "typing…" comes first.
  function message(card, run) {
    const from = card.from;
    const time = `${weekday(run.day).slice(0, 3)} ${String(7 + run.slot * 3).padStart(2, "0")}:${run.slot % 2 ? "40" : "10"}`;
    const bubble = h("div", { class: "bubble" }, tx(card.text));
    const typing = h("div", { class: "bubble typing", "aria-hidden": "true" }, h("i"), h("i"), h("i"));
    const wrap = h("div", { class: "msg" },
      from ? avatar(from, "avatar-lg") : h("span", { class: "avatar avatar-lg avatar-me", "aria-hidden": "true" }, "📨"),
      h("div", { class: "msg-body" },
        h("div", { class: "msg-meta" }, h("strong", null, from ? from.name : t("inbox")), from ? h("span", { class: "muted" }, tx(from.role)) : null,
          h("span", { class: "muted msg-time" }, time)),
        W.typed === card.id || reducedMotion() ? bubble : typing,
        h("div", { class: "msg-tags" },
          card.followup ? h("span", { class: "tag tag-warn" }, "↪ ", t("followupTag")) : null,
          card.pillar ? h("span", { class: "pillar-chip", title: t("compass") }, h("span", { "aria-hidden": "true" }, card.pillar.icon), " ", tx(card.pillar.title)) : null)));
    if (W.typed !== card.id && !reducedMotion()) {
      W.typed = card.id;
      setTimeout(() => { if (typing.isConnected) typing.replaceWith(bubble); }, 750);
    }
    W.typed = card.id;
    return wrap;
  }

  function renderCard() {
    const v = W.view;
    const { run, card } = v;
    const pick = W.pick;
    const error = h("p", { class: "error-text", role: "alert" });
    // Picking only updates the pressed state in place (re-drawing the card would replay its animation).
    const choose = (key, value) => {
      pick[key] = value;
      document.querySelectorAll(`[data-pick="${key}"]`).forEach((button) =>
        button.setAttribute("aria-pressed", String(button.dataset.value === String(value))));
      const ready = pick.person !== undefined && pick.action;
      play.setAttribute("aria-disabled", String(!ready));
      play.classList.toggle("ready", Boolean(ready));
      if (ready) error.textContent = "";
    };

    const who = h("fieldset", { class: "play-step" }, h("legend", null, h("span", { class: "step-no" }, "1"), t("whoQ")),
      h("div", { class: "who-row" },
        h("button", { class: "who", type: "button", "data-pick": "person", "data-value": "null", "aria-pressed": String(pick.person === null), onclick: () => choose("person", null) },
          avatar(null), h("span", null, t("nobody"))),
        v.deck.map((p) => h("button", { class: "who", type: "button", "data-pick": "person", "data-value": p.id, "aria-pressed": String(pick.person === p.id), title: tx(p.role),
          onclick: () => choose("person", p.id) }, avatar(p), h("span", null, p.name.split(" ")[0], h("small", null, tx(p.role)))))));

    const what = h("fieldset", { class: "play-step" }, h("legend", null, h("span", { class: "step-no" }, "2"), t("whatQ")),
      h("div", { class: "options" }, card.actions.map((a, i) => h("button", { class: "option", type: "button", "data-pick": "action", "data-value": a.id, "aria-pressed": String(pick.action === a.id),
        onclick: () => choose("action", a.id) }, h("span", { class: "option-key", "aria-hidden": "true" }, "ABCD"[i]), h("span", null, tx(a.text))))));

    const ready = pick.person !== undefined && pick.action;
    const play = h("button", { class: `btn play-btn ${ready ? "ready" : ""}`, type: "button", "aria-disabled": String(!ready), onclick: async () => {
      if (pick.person === undefined || !pick.action) { error.textContent = t("pickBoth"); return; }
      if (W.busy) return;
      W.busy = true; play.disabled = true;
      try {
        const res = await api("POST", `/api/weeks/${encodeURIComponent(W.id)}/play`, { person: pick.person, action: pick.action });
        W.outcome = res.outcome; W.view = res.view; W.journeyOutcome = res.journeys && res.journeys[S.journeyId];
        W.lastPerson = pick.person;
        W.pick = { person: undefined, action: null };
        W.day.points += res.outcome.points;
        W.day.perfect += res.outcome.points === res.outcome.max_points ? 1 : 0;
        if (W.journeyOutcome) { await L.refreshSummary().catch(() => null); }
        renderOutcome(); window.scrollTo(0, 0);
      } catch (err) { error.textContent = err.message; play.disabled = false; }
      finally { W.busy = false; }
    } }, t("playCard"), " →");

    show(h("div", { class: "week-page" }, hud(run),
      h("article", { class: "card play-card deal" },
        h("p", { class: "eyebrow" }, `${weekday(run.day)} · ${t("card")} ${run.slot + 1}/${run.cards_today}`),
        message(card, run),
        who, what, error, h("div", { class: "play-bar" }, play))));
  }

  function renderOutcome() {
    const o = W.outcome;
    const v = W.view;
    const level = o.points;
    const pointsNode = h("strong", null, `+${o.points}`);
    const nextLabel = o.finished ? t("seeWeek") : o.day_ended ? `${weekday(v.run.day - 1 < 0 ? 0 : v.run.day - 1)} ${t("dayOver")}` : t("nextCard");
    const person = W.lastPerson ? v.deck.find((p) => W.lastPerson === p.id) : null;
    const chips = [];
    if (o.right_person) chips.push(h("span", { class: "chip chip-good" }, "✓ ", o.self_was_right ? t("yoursToHandle") : t("rightPerson")));
    if (o.hint) chips.push(h("span", { class: "chip chip-hint" }, "💡 ", t("tryAsk"), " ", h("strong", null, o.hint.person.name), o.hint.in_deck ? "" : ` (${t("notMetYet")})`));
    (o.met || []).forEach((p) => chips.push(h("span", { class: "chip chip-new" }, avatar(p), t("newContact"), ": ", h("strong", null, p.name))));
    if (o.followup_coming) chips.push(h("span", { class: "chip chip-warn" }, "↪ ", t("comesBack")));

    const card = h("article", { class: "card play-card outcome", "aria-live": "polite" },
      h("div", { class: `verdict v${level}` },
        h("span", { class: "verdict-emoji", "aria-hidden": "true" }, ["😬", "🤔", "👍", "🎉"][level]),
        h("div", null, h("p", { class: "verdict-word" }, t(`verdict${level}`)),
          h("p", { class: "verdict-points" }, pointsNode, h("span", null, ` / ${o.max_points} ${t("points")}`),
            o.trust_change ? h("span", { class: `trust-change ${o.trust_change > 0 ? "up" : "down"}` }, ` 🤝 ${o.trust_change > 0 ? "+" : ""}${o.trust_change}`) : null)),
        o.streak >= 2 ? h("span", { class: "streak-badge" }, `🔥 ${o.streak} ${t("inARow")}`) : null),
      h("p", { class: "outcome-result" }, tx(o.result)),
      o.reply ? h("div", { class: "msg reply-msg" }, person ? avatar(person) : null,
        h("div", { class: "msg-body" }, person ? h("div", { class: "msg-meta" }, h("strong", null, person.name)) : null, h("div", { class: "bubble" }, tx(o.reply)))) : null,
      chips.length ? h("div", { class: "chip-row" }, chips) : null,
      o.best_action ? h("p", { class: "outcome-better" }, "🎯 ", h("strong", null, t("betterAction"), ": "), tx(o.best_action)) : null,
      h("div", { class: "lesson" }, h("strong", null, "🧭 ", t("remember"), ": "), tx(o.lesson)), sourceLinks(o.sources),
      h("div", { class: "play-bar" }, h("button", { class: "btn", type: "button", onclick: () => {
        W.outcome = null;
        if (o.finished) { W.showRecap = true; W.playing = false; }
        else if (o.day_ended) { W.splash = { ...W.day, day: v.run.day }; W.day = { points: 0, perfect: 0 }; }
        renderWeek(); window.scrollTo(0, 0);
      } }, nextLabel, " →")));

    show(h("div", { class: "week-page" }, v.run ? hud(v.run) : null, card));
    countUp(pointsNode, o.points);
    if (level === 3) confetti(card);
  }

  // Between days: a short break with the day's result.
  function renderSplash() {
    const s = W.splash;
    show(h("div", { class: "week-page" }, hud(W.view.run),
      h("section", { class: "card day-splash" },
        h("p", { class: "eyebrow" }, `${weekday(s.day - 1)} ${t("dayOver")}`),
        h("div", { class: "splash-stats" },
          h("div", null, h("strong", null, `+${s.points}`), h("span", null, t("todayPoints"))),
          h("div", null, h("strong", null, String(s.perfect)), h("span", null, t("perfectToday"))),
          h("div", null, h("strong", null, String(W.view.run.trust)), h("span", null, t("trust")))),
        h("p", { class: "splash-day", "aria-hidden": "true" }, "☀️"),
        h("h1", null, `${weekday(s.day)}, 06:00`),
        h("button", { class: "btn", type: "button", onclick: () => { W.splash = null; renderWeek(); window.scrollTo(0, 0); } },
          "▶ ", t("startDay"), " ", weekday(s.day).toLowerCase()))));
  }

  function renderRecap() {
    const r = W.view.recap;
    const jo = W.journeyOutcome;
    const host = h("section", { class: `card recap ${r.passed ? "passed" : ""}` },
      h("p", { class: "eyebrow" }, "🎴 ", tx(W.view.week.title)),
      h("h1", null, r.passed ? t("weekDone") : t("weekFailed")),
      h("div", { class: "recap-stars" }, stars(r.stars)),
      h("div", { class: "splash-stats" },
        h("div", null, h("strong", null, `${r.score}/${r.max}`), h("span", null, `${t("points")} · ${r.percent} %`)),
        h("div", null, h("strong", null, `${r.trust}`), h("span", null, `🤝 ${t("trust")} (${r.trust_change >= 0 ? "+" : ""}${r.trust_change})`)),
        h("div", null, h("strong", null, `🔥 ${r.best_streak || 0}`), h("span", null, t("bestStreak"))),
        h("div", null, h("strong", null, String(r.perfect || 0)), h("span", null, t("perfectCards")))),
      jo ? h("p", { class: "tag tag-green" }, "✓ ", t("stepDone"), jo.xp_gained ? ` · +${jo.xp_gained} XP` : "") : null,
      h("div", { class: "btn-row" },
        h("a", { class: "btn", href: "#/speed" }, "⚡ ", t("bonusRound")),
        h("button", { class: "btn btn-secondary", type: "button", onclick: startWeek }, "↺ ", t("playAgain")),
        backButton()));
    show(h("div", { class: "week-page" }, host,
      r.pillars.length ? h("section", { class: "card" }, h("h2", { class: "card-title" }, t("compassResult")),
        h("div", { class: "pillar-results" }, r.pillars.map((p) => h("div", { class: "pillar-result" },
          h("span", { class: "pillar-icon", "aria-hidden": "true" }, p.icon), h("strong", null, tx(p.title)),
          h("span", { class: "good" }, `✓ ${p.good} ${t("supported")}`), h("span", { class: "missed" }, `✗ ${p.missed} ${t("missed")}`))))) : null,
      r.met.length ? h("section", { class: "card" }, h("h2", { class: "card-title" }, t("metThisWeek")),
        h("div", { class: "deck-row" }, r.met.map((p) => h("span", { class: "deck-person" }, avatar(p), h("span", null, p.name)))),
        h("a", { class: "btn btn-secondary btn-small", href: "#/people" }, t("peopleTitle"), " →")) : null,
      r.review.length ? h("section", { class: "card" }, h("h2", { class: "card-title" }, t("review")),
        h("ul", { class: "review-list" }, r.review.map((item) => h("li", null, h("p", { class: "muted" }, tx(item.text)),
          h("p", null, "🧭 ", tx(item.lesson)), sourceLinks(item.sources))))) : null));
    if (r.passed) confetti(host);
  }

  // ------------------------------------------------------------------ "Who do you call?" speed round
  const SECONDS = 10;
  const QUESTIONS = 5;
  const SR = { qs: [], i: 0, score: 0, correct: 0, answer: undefined, timer: null, left: SECONDS };
  const bestKey = () => `leaderhub.speed.${(S.session && S.session.user) || "guest"}`;
  function speedBest() { try { return Number(window.localStorage.getItem(bestKey())) || 0; } catch { return 0; } }
  function saveBest(score) { try { if (score > speedBest()) { window.localStorage.setItem(bestKey(), String(score)); return true; } } catch { /* storage blocked */ } return false; }

  function buildQuestions(people) {
    const known = people.filter((p) => p.quiz !== false && topicsOf(p).length);
    const pool = known.filter((p) => p.known || p.status !== "not_met");
    const players = pool.length >= 4 ? pool : known;
    return shuffle(players).slice(0, QUESTIONS).map((person) => {
      const topic = shuffle(topicsOf(person))[0];
      const others = shuffle(players.filter((p) => p.id !== person.id)).slice(0, 2);
      return { topic, answer: person, options: shuffle([person, ...others]) };
    });
  }

  VIEWS.speed = async () => {
    clearInterval(SR.timer);
    loading();
    try { await loadPeople(); } catch (err) { return failed(err); }
    Object.assign(SR, { qs: buildQuestions(P.data.people), i: 0, score: 0, correct: 0, answer: undefined });
    if (SR.qs.length < 3) {
      return show(h("div", { class: "state-panel" }, h("strong", null, t("speedFew")), h("a", { class: "btn", href: "#/play" }, t("toGames"))));
    }
    renderSpeedStart();
  };

  function renderSpeedStart() {
    show(h("div", { class: "week-page" }, h("section", { class: "card speed-card" },
      h("p", { class: "eyebrow" }, "⚡ ", t("speedTitle")),
      h("h1", null, t("speedTitle")),
      h("p", { class: "lead" }, t("speedLead")),
      speedBest() ? h("p", null, `${t("speedBest")}: `, h("strong", null, String(speedBest()))) : null,
      h("div", { class: "btn-row" }, h("button", { class: "btn", type: "button", onclick: nextQuestion }, "▶ ", t("speedStart")),
        h("a", { class: "btn btn-secondary", href: "#/play" }, t("toGames"))))));
  }

  function nextQuestion() {
    SR.answer = undefined;
    SR.left = SECONDS;
    renderQuestion();
    const started = Date.now();
    clearInterval(SR.timer);
    SR.timer = setInterval(() => {
      if (!location.hash.startsWith("#/speed")) { clearInterval(SR.timer); return; }
      SR.left = Math.max(0, SECONDS - (Date.now() - started) / 1000);
      const bar = document.querySelector(".speed-timer span");
      if (bar) bar.style.width = `${(SR.left / SECONDS) * 100}%`;
      if (SR.left <= 0) answer(null);
    }, 100);
  }

  function answer(person) {
    if (SR.answer !== undefined) return;
    clearInterval(SR.timer);
    const q = SR.qs[SR.i];
    SR.answer = person ? person.id : null;
    if (person && person.id === q.answer.id) {
      SR.correct += 1;
      SR.score += 10 + Math.round(SR.left);
    }
    renderQuestion();
  }

  function renderQuestion() {
    const q = SR.qs[SR.i];
    const done = SR.answer !== undefined;
    const right = done && SR.answer === q.answer.id;
    const card = h("section", { class: "card speed-card" },
      h("div", { class: "speed-top" }, h("span", { class: "eyebrow" }, `⚡ ${SR.i + 1}/${SR.qs.length}`), h("span", { class: "score-pill" }, `⭐ ${SR.score}`)),
      h("div", { class: "speed-timer", role: "timer", "aria-label": `${Math.ceil(SR.left)} s` }, h("span", { style: `width:${(SR.left / SECONDS) * 100}%` })),
      h("h1", { class: "speed-q" }, t("speedQ"), " ", h("span", { class: "speed-topic" }, `“${q.topic}”`), "?"),
      h("div", { class: "speed-options" }, q.options.map((p) => {
        const state = !done ? "" : p.id === q.answer.id ? "right" : p.id === SR.answer ? "wrong" : "dim";
        return h("button", { class: `speed-option ${state}`, type: "button", disabled: done, onclick: () => answer(p) },
          avatar(p, "avatar-lg"), h("strong", null, p.name), h("span", { class: "muted" }, tx(p.role)));
      })),
      done ? h("div", { class: `speed-feedback ${right ? "good" : "bad"}`, role: "status" },
        h("strong", null, right ? `✓ +${10 + Math.round(SR.left)}` : SR.answer === null ? `⏱ ${t("timeUp")}` : `✗ ${t("speedWrong")}`),
        h("span", null, " ", q.answer.name, " · 📍 ", tx(q.answer.where)),
        h("div", { class: "topic-chips" }, topicsOf(q.answer).map((topic) => h("span", { class: "topic-chip" }, topic)))) : null,
      done ? h("div", { class: "play-bar" }, h("button", { class: "btn", type: "button", onclick: () => {
        SR.i += 1;
        if (SR.i >= SR.qs.length) renderSpeedEnd(); else nextQuestion();
      } }, SR.i + 1 >= SR.qs.length ? t("speedFinish") : t("speedNext"), " →")) : null);
    show(h("div", { class: "week-page" }, card));
    if (done && right && !reducedMotion()) confetti(card);
  }

  function renderSpeedEnd() {
    const isBest = saveBest(SR.score);
    const card = h("section", { class: "card speed-card recap passed" },
      h("p", { class: "eyebrow" }, "⚡ ", t("speedTitle")),
      h("h1", null, t("speedDone")),
      h("div", { class: "splash-stats" },
        h("div", null, h("strong", null, String(SR.score)), h("span", null, t("speedScore"))),
        h("div", null, h("strong", null, `${SR.correct}/${SR.qs.length}`), h("span", null, t("speedCorrect"))),
        h("div", null, h("strong", null, String(speedBest())), h("span", null, isBest ? `🏆 ${t("newBest")}` : t("speedBest")))),
      h("div", { class: "btn-row" },
        h("button", { class: "btn", type: "button", onclick: () => VIEWS.speed() }, "↺ ", t("speedAgain")),
        h("a", { class: "btn btn-secondary", href: "#/people" }, t("peopleTitle")),
        h("a", { class: "btn btn-secondary", href: "#/play" }, t("toGames"))));
    show(h("div", { class: "week-page" }, card));
    if (SR.correct >= 4) confetti(card);
  }
})();
