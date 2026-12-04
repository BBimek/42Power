// "My people" directory and the Games page.
// Uses the small API that journey.js exposes (window.LeaderHub).
// Content: config/game (people, directory). Synthetic people and contact details only.
(() => {
  "use strict";
  const L = window.LeaderHub;
  if (!L) return;
  const { S, h, t, tx, api, toast, show, VIEWS } = L;

  L.addText({
    en: {
      peopleTitle: "My people", peopleLead: "Your manager, your team and the contacts you will need. Mark who you have met; your notes are private.",
      metCount: "met", search: "Search people, rooms or topics", statusNot_met: "Not met yet", statusMet: "Met", statusOne_to_one: "Had a 1:1",
      askAbout: "Ask about", room: "Room", call: "Call", email: "Email", atWork: "At work", until: "until", offNow: "Not at work", back: "back",
      today: "today", hoursNote: "Presence is based on working hours.",
      yourNote: "Your notes", notePh: "e.g. Prefers Teams for urgent things. Wants to grow into quality.", saveNote: "Save",
      noteSaved: "Note saved.", markStatus: "Status", noMatch: "Nobody matches your search.", playTitle: "Games", playLead: "Learn by playing: crack today's puzzle, solve real problems from a leader's week and drive through 130 years of Škoda history.",
      speedBest: "Your best", notPlayed: "Not played yet", played: "Played", playNow: "Play", toMap: "Back to the map", weekdays: "Monday,Tuesday,Wednesday,Thursday,Friday,Saturday,Sunday", addPeople: "Add people", searchCompany: "Search the company: name, team, topic", directoryLead: "People from across the company. Add the ones you work with.",
      add: "Add", added: "Added", contactAdded: "added to My people", removeContact: "Remove from My people", contactRemoved: "Contact removed.",
      edit: "Edit", done: "Done", editTopics: "Edit topics", addTopic: "Add topic", removeTopic: "Remove topic", resetTopics: "Reset to default topics",
      topicPh: "e.g. Night shifts", noTopics: "No topics yet.", addNote: "Add a note", editNote: "Edit note", cancel: "Cancel", close: "Close",
      },
    cs: {
      peopleTitle: "Moji lidé", peopleLead: "Vaše nadřízená, váš tým a kontakty, které budete potřebovat. Označte si, koho už znáte; poznámky jsou soukromé.",
      metCount: "poznáno", search: "Hledat lidi, místnosti nebo témata", statusNot_met: "Zatím nepoznáno", statusMet: "Poznáno", statusOne_to_one: "Proběhlo 1:1",
      askAbout: "Obraťte se kvůli", room: "Místnost", call: "Volat", email: "E-mail", atWork: "V práci", until: "do", offNow: "Mimo práci", back: "zpět",
      today: "dnes", hoursNote: "Přítomnost vychází z pracovní doby.",
      yourNote: "Vaše poznámky", notePh: "např. Na urgentní věci preferuje Teams. Chce se rozvíjet v kvalitě.", saveNote: "Uložit",
      noteSaved: "Poznámka uložena.", markStatus: "Stav", noMatch: "Hledání neodpovídá nikdo.", playTitle: "Hry", playLead: "Učte se hrou: rozlouskněte dnešní hádanku, vyřešte skutečné problémy z týdne lídra a projeďte 130 let historie Škody.",
      speedBest: "Váš rekord", notPlayed: "Zatím nehráno", played: "Hráno", playNow: "Hrát", toMap: "Zpět na mapu", weekdays: "Pondělí,Úterý,Středa,Čtvrtek,Pátek,Sobota,Neděle", addPeople: "Přidat lidi", searchCompany: "Hledat ve firmě: jméno, tým, téma", directoryLead: "Lidé z celé firmy. Přidejte si ty, se kterými pracujete.",
      add: "Přidat", added: "Přidáno", contactAdded: "přidáno do Mých lidí", removeContact: "Odebrat z Mých lidí", contactRemoved: "Kontakt odebrán.",
      edit: "Upravit", done: "Hotovo", editTopics: "Upravit témata", addTopic: "Přidat téma", removeTopic: "Odebrat téma", resetTopics: "Obnovit výchozí témata",
      topicPh: "např. Noční směny", noTopics: "Zatím žádná témata.", addNote: "Přidat poznámku", editNote: "Upravit poznámku", cancel: "Zrušit", close: "Zavřít",
      }
  });

  const reducedMotion = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const loading = () => show(h("div", { class: "state-panel" }, h("div", { class: "spinner", "aria-hidden": "true" })));
  const failed = (err) => show(h("div", { class: "state-panel", role: "alert" }, h("strong", null, err.message),
    h("a", { class: "btn", href: "#/journey" }, t("toMap"))));
  const weekday = (index) => t("weekdays").split(",")[((index % 7) + 7) % 7];
  const stars = (n) => h("span", { class: "stars-line", "aria-label": `${n}/3` }, "★".repeat(n), h("span", { class: "star-off" }, "☆".repeat(3 - n)));

  function avatar(person, size = "", presence = null) {
    if (!person) return h("span", { class: `avatar avatar-me ${size}`, "aria-hidden": "true" }, "🙋");
    return h("span", { class: `avatar ${size}`, style: `background:${person.color || "#e6f8ed"}`, "aria-hidden": "true" }, person.initials || "?",
      presence ? h("span", { class: `presence-dot ${presence.in ? "in" : "out"}` }) : null);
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
        h("button", { class: "btn btn-small", type: "button", onclick: openDirectory }, "＋ ", t("addPeople"))),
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
          h("span", { "aria-hidden": "true" }, "✉"), h("span", null, person.email)) : null,
        L.casePinButton ? L.casePinButton("person", person.id, person.name) : null),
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
        L.casePinButton ? L.casePinButton("person", e.id, e.name) : null,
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
    // Leader on Duty runs whole shifts; its major conflicts open the open challenges (also playable on their own).
    const [drive, ch, day, duty] = await Promise.all([L.driveProgress ? L.driveProgress().catch(() => null) : null,
      L.challengeSummary ? L.challengeSummary().catch(() => null) : null, L.dailySummary ? L.dailySummary().catch(() => null) : null,
      L.dutySummary ? L.dutySummary().catch(() => null) : null]);
    show(h("div", { class: "play-hub" },
      h("header", { class: "people-head" }, h("div", null, h("h1", null, "🎮 ", t("playTitle")), h("p", { class: "muted" }, t("playLead")))),
      h("div", { class: "hub-grid" },
        day ? h("a", { class: "hub-tile hub-daily", href: "#/daily" },
          h("span", { class: "hub-number", "aria-hidden": "true" }, "🧩"),
          h("span", { class: "hub-body" }, h("strong", null, `${t("dyTile")} · ${t("dyNo")} ${day.number}`), h("span", { class: "muted" }, t("dyTileLead"))),
          h("span", { class: "hub-meta" },
            day.done ? h("span", null, day.won ? `✓ ${t("dyWon")} · ${t("dyMiss")}: ${day.mistakes}` : `✗ ${t("dyPlayed")}`) : h("span", { class: "muted" }, t("dyNotPlayed")),
            h("span", { class: "muted" }, `🔥 ${day.streak} · ${day.finished_today} ${t("dyFinishedBy")}`)),
          h("span", { class: "btn btn-small hub-play", "aria-hidden": "true" }, "▶ ", t("playNow"))) : null,
        duty ? h("a", { class: "hub-tile hub-duty", href: "#/duty" },
          h("span", { class: "hub-number", "aria-hidden": "true" }, "🏭"),
          h("span", { class: "hub-body" }, h("strong", null, t("dutyTitle")), h("span", { class: "muted" }, t("dutyTileLead"))),
          h("span", { class: "hub-meta" },
            duty.played ? h("span", null, `★ ${duty.stars}/${duty.max_stars} ${t("dutyStars")}`) : h("span", { class: "muted" }, t("notPlayed")),
            h("span", { class: "muted" }, `${duty.xp}${duty.xp_goal ? `/${duty.xp_goal}` : ""} XP · 💻`)),
          h("span", { class: "btn btn-small hub-play", "aria-hidden": "true" }, "▶ ", t("playNow"))) : null,
        ch ? h("a", { class: "hub-tile hub-duty", href: "#/challenges" },
          h("span", { class: "hub-number", "aria-hidden": "true" }, "🎯"),
          h("span", { class: "hub-body" }, h("strong", null, t("chTile")), h("span", { class: "muted" }, t("chTileLead"))),
          h("span", { class: "hub-meta" },
            ch.done ? h("span", null, `★ ${ch.stars}/${ch.max_stars} ${t("chStars")}`) : h("span", { class: "muted" }, t("notPlayed")),
            h("span", { class: "muted" }, `${ch.done}/${ch.challenges.length} ${t("chDone").toLowerCase()}`)),
          h("span", { class: "btn btn-small hub-play", "aria-hidden": "true" }, "▶ ", t("playNow"))) : null,
        drive ? h("a", { class: "hub-tile hub-drive", href: "#/drive" },
          h("span", { class: "hub-number", "aria-hidden": "true" }, "🚲"),
          h("span", { class: "hub-body" }, h("strong", null, t("driveTitle")), h("span", { class: "muted" }, t("driveLead"))),
          h("span", { class: "hub-meta" },
            drive.earned || drive.plays ? h("span", null, `🏅 ${drive.earned}/${drive.total} ${t("milestones")}`) : h("span", { class: "muted" }, t("notPlayed")),
            drive.best ? h("span", { class: "muted" }, `${t("speedBest")}: ${drive.best.score}`) : null),
          h("span", { class: "btn btn-small hub-play", "aria-hidden": "true" }, "▶ ", t("playNow"))) : null)));
  };
})();
