// Leaders (#/leaders, admin only): oversight of every leader – journey progress, challenges, the daily puzzle –
// plus new accounts, password resets and a personalised journey (assigned journey, experience, focus topics).
// Server: route_leaders in src/leaderhub/server.py, accounts in src/leaderhub/accounts.py. Styles: web/css/leaders.css.
(() => {
  "use strict";
  const L = window.LeaderHub;
  if (!L) return;
  const { S, h, t, tx, api, toast, show, VIEWS } = L;

  L.addText({
    en: {
      navLeaders: "Leaders", ldTitle: "Leaders", ldLead: "See how every leader is doing and tailor their journey.",
      ldCount: "Leaders", ldActive: "Active in the last 7 days", ldAvg: "Average journey progress", ldDaily: "Played today's puzzle",
      ldName: "Leader", ldJourney: "Journey", ldXp: "XP", ldLast: "Last active", ldChallenges: "Challenges", ldPuzzle: "Daily Four", ldPeople: "People",
      ldNever: "never", ldOpen: "Open", ldAdd: "Add a leader", ldUser: "Username", ldFullName: "Full name", ldPassword: "Starting password (8+ characters)",
      ldCreate: "Create account", ldCreated: "Account created. Give the leader their username and starting password.",
      ldQuestions: "Add journey questions in Content admin", ldBack: "All leaders", ldPersonal: "Personalise the journey",
      ldPersonalLead: "The leader sees these settings the next time they open their journey.", ldDefault: "Default journey",
      ldExperience: "Experience", ldFirst: "First-time leader", ldExperienced: "Experienced leader", ldFocus: "Focus topics (missions on these are marked 'For you', up to 5)",
      ldSave: "Save", ldSaved: "Saved.", ldNewPassword: "New password", ldSetPassword: "Set password", ldPasswordSet: "Password changed.",
      ldEnvUser: "This login comes from .env, so its password is changed there.", ldLevels: "Journey progress", ldNoDaily: "No finished puzzles yet.",
      ldToday: { won: "solved today", lost: "missed today", playing: "playing" }, ldLocked: "locked", ldDone: "done", ldAvailable: "open",
      ldEmpty: "No leaders yet. Add the first one below.",
    },
    cs: {
      navLeaders: "Lídři", ldTitle: "Lídři", ldLead: "Podívejte se, jak se kterému lídrovi daří, a upravte mu cestu na míru.",
      ldCount: "Lídři", ldActive: "Aktivní za posledních 7 dní", ldAvg: "Průměrný postup cestou", ldDaily: "Hráli dnešní hádanku",
      ldName: "Lídr", ldJourney: "Cesta", ldXp: "XP", ldLast: "Naposledy aktivní", ldChallenges: "Výzvy", ldPuzzle: "Denní čtyřka", ldPeople: "Lidé",
      ldNever: "nikdy", ldOpen: "Otevřít", ldAdd: "Přidat lídra", ldUser: "Uživatelské jméno", ldFullName: "Celé jméno", ldPassword: "Úvodní heslo (aspoň 8 znaků)",
      ldCreate: "Vytvořit účet", ldCreated: "Účet vytvořen. Předejte lídrovi uživatelské jméno a úvodní heslo.",
      ldQuestions: "Otázky do cesty přidáte ve Správě obsahu", ldBack: "Všichni lídři", ldPersonal: "Cesta na míru",
      ldPersonalLead: "Lídr uvidí tato nastavení, až příště otevře svou cestu.", ldDefault: "Výchozí cesta",
      ldExperience: "Zkušenost", ldFirst: "Nový lídr", ldExperienced: "Zkušený lídr", ldFocus: "Témata, na která se zaměřit (mise k nim jsou označené „Pro vás“, nejvýš 5)",
      ldSave: "Uložit", ldSaved: "Uloženo.", ldNewPassword: "Nové heslo", ldSetPassword: "Nastavit heslo", ldPasswordSet: "Heslo změněno.",
      ldEnvUser: "Tohle přihlášení je z .env, heslo se proto mění tam.", ldLevels: "Postup cestou", ldNoDaily: "Zatím žádná dokončená hádanka.",
      ldToday: { won: "dnes vyřešeno", lost: "dnes nevyšlo", playing: "hraje" }, ldLocked: "zamčeno", ldDone: "hotovo", ldAvailable: "otevřeno",
      ldEmpty: "Zatím žádní lídři. Prvního přidejte níže.",
    },
  });

  const pct = (r) => (r.missions_total ? Math.round((100 * r.missions_done) / r.missions_total) : 0);
  const daysAgo = (iso) => (iso ? Math.round((Date.now() - new Date(`${iso}T12:00:00`)) / 86400000) : null);
  const lastActive = (iso) => {
    const d = daysAgo(iso);
    if (d == null) return t("ldNever");
    return new Date(`${iso}T12:00:00`).toLocaleDateString(S.lang === "cs" ? "cs-CZ" : "en-GB", { day: "numeric", month: "short" });
  };
  const bar = (value) => h("span", { class: "ld-bar", role: "img", "aria-label": `${value}%` }, h("span", { style: `width:${value}%` }));
  const field = (label, input) => h("label", { class: "ld-field" }, h("span", null, label), input);
  const denied = () => show(h("div", { class: "state-panel", role: "alert" }, h("span", { style: "font-size:40px", "aria-hidden": "true" }, "🔐"),
    h("strong", null, t("adminOnly")), h("span", { class: "muted" }, t("adminOnlyHint"))));

  VIEWS.leaders = async (user) => {
    if (!S.session || S.session.role !== "admin") return denied();
    show(h("div", { class: "state-panel" }, h("div", { class: "spinner", "aria-hidden": "true" })));
    try {
      return user ? detail(await api("GET", `/api/admin/leaders/${encodeURIComponent(user)}`))
        : overview(await api("GET", "/api/admin/leaders"));
    } catch (err) {
      show(h("div", { class: "state-panel", role: "alert" }, h("strong", null, err.message), h("a", { class: "btn", href: "#/leaders" }, t("ldBack"))));
    }
  };

  // ------------------------------------------------------------------ all leaders
  function overview(data) {
    const rows = data.leaders;
    const active = rows.filter((r) => { const d = daysAgo(r.last_active); return d != null && d <= 7; }).length;
    const avg = rows.length ? Math.round(rows.reduce((sum, r) => sum + pct(r), 0) / rows.length) : 0;
    const played = rows.filter((r) => r.daily.today).length;

    const user = h("input", { class: "input", required: true, pattern: "[a-z0-9][a-z0-9_\\-]{0,63}", autocomplete: "off" });
    const name = h("input", { class: "input", autocomplete: "off" });
    const password = h("input", { class: "input", type: "password", minlength: "8", required: true, autocomplete: "new-password" });
    const form = h("form", { class: "ld-form", onsubmit: async (event) => {
      event.preventDefault();
      try {
        await api("POST", "/api/admin/leaders", { user: user.value.trim(), name: name.value, password: password.value });
        toast(t("ldCreated"));
        VIEWS.leaders();
      } catch (err) { toast(err.message); }
    } }, field(t("ldUser"), user), field(t("ldFullName"), name), field(t("ldPassword"), password),
      h("button", { class: "btn", type: "submit" }, "＋ ", t("ldCreate")));

    show(h("div", { class: "leaders-page" },
      h("header", { class: "people-head" }, h("div", null, h("h1", null, "👥 ", t("ldTitle")), h("p", { class: "muted" }, t("ldLead"))),
        h("a", { class: "btn btn-secondary btn-small", href: "#/admin" }, "✎ ", t("ldQuestions"))),
      h("div", { class: "ld-stats" },
        [[rows.length, t("ldCount")], [active, t("ldActive")], [`${avg}%`, t("ldAvg")], [`${played}/${rows.length}`, t("ldDaily")]]
          .map(([value, label]) => h("div", { class: "card ld-stat" }, h("strong", null, String(value)), h("span", { class: "muted" }, label)))),
      h("section", { class: "card ld-table-wrap" }, rows.length ? h("table", { class: "ld-table" },
        h("thead", null, h("tr", null, ...[t("ldName"), t("ldJourney"), t("ldXp"), t("ldLast"), t("ldChallenges"), t("ldPuzzle"), t("ldPeople"), ""]
          .map((x) => h("th", { scope: "col" }, x)))),
        h("tbody", null, rows.map((r) => h("tr", null,
          h("td", null, h("a", { href: `#/leaders/${encodeURIComponent(r.user)}` }, h("strong", null, r.name)), h("br"), h("span", { class: "muted" }, r.user)),
          h("td", null, h("span", { class: "ld-progress" }, bar(pct(r)), `${r.missions_done}/${r.missions_total}`), h("br"), h("span", { class: "muted" }, tx(r.journey_title))),
          h("td", null, r.xp),
          h("td", null, lastActive(r.last_active)),
          h("td", null, `★ ${r.challenges.stars}/${r.challenges.max_stars}`),
          h("td", null, `🔥 ${r.daily.streak}`, r.daily.today ? h("span", { class: "muted" }, ` · ${t("ldToday")[r.daily.today]}`) : null),
          h("td", null, r.people),
          h("td", null, h("a", { class: "btn btn-small btn-secondary", href: `#/leaders/${encodeURIComponent(r.user)}` }, t("ldOpen")))))))
        : h("p", { class: "muted" }, t("ldEmpty"))),
      h("details", { class: "card ld-add", open: rows.length ? null : true }, h("summary", null, "＋ ", t("ldAdd")), form)));
  }

  // ------------------------------------------------------------------ one leader
  function detail(r) {
    const journeys = S.journeys || [];
    const journey = h("select", { class: "input" }, h("option", { value: "" }, t("ldDefault")),
      ...journeys.map((j) => h("option", { value: j.id, selected: r.assigned === j.id ? true : null }, tx(j.title))));
    const experience = h("select", { class: "input" },
      h("option", { value: "first_time", selected: r.profile && r.profile.experience === "first_time" ? true : null }, t("ldFirst")),
      h("option", { value: "experienced", selected: r.profile && r.profile.experience === "experienced" ? true : null }, t("ldExperienced")));
    const chosen = new Set((r.profile && r.profile.priorities) || []);
    const topics = h("div", { class: "ld-topics" }, (S.categories || []).map((c) => h("label", { class: "ld-topic" },
      h("input", { type: "checkbox", value: c.id, checked: chosen.has(c.id) ? true : null }), tx(c.name))));
    const save = h("form", { class: "ld-form", onsubmit: async (event) => {
      event.preventDefault();
      const priorities = [...topics.querySelectorAll("input:checked")].map((i) => i.value);
      if (priorities.length > 5) return toast(t("ldFocus"));
      try {
        detail(await api("PUT", `/api/admin/leaders/${encodeURIComponent(r.user)}`, { journey: journey.value, experience: experience.value, priorities }));
        toast(t("ldSaved"));
      } catch (err) { toast(err.message); }
    } }, field(t("ldJourney"), journey), field(t("ldExperience"), experience),
      h("fieldset", { class: "ld-field" }, h("legend", null, t("ldFocus")), topics),
      h("button", { class: "btn", type: "submit" }, t("ldSave")));

    const newPassword = h("input", { class: "input", type: "password", minlength: "8", required: true, autocomplete: "new-password" });
    const passwordForm = r.account ? h("form", { class: "ld-form ld-inline", onsubmit: async (event) => {
      event.preventDefault();
      try { await api("POST", `/api/admin/leaders/${encodeURIComponent(r.user)}/password`, { password: newPassword.value }); newPassword.value = ""; toast(t("ldPasswordSet")); }
      catch (err) { toast(err.message); }
    } }, field(t("ldNewPassword"), newPassword), h("button", { class: "btn btn-secondary", type: "submit" }, t("ldSetPassword")))
      : h("p", { class: "muted" }, t("ldEnvUser"));

    const status = { completed: ["✓", t("ldDone")], available: ["○", t("ldAvailable")], locked: ["🔒", t("ldLocked")] };
    show(h("div", { class: "leaders-page" },
      h("a", { class: "link-btn back-link", href: "#/leaders" }, "← ", t("ldBack")),
      h("header", { class: "people-head" }, h("div", null, h("h1", null, r.name), h("p", { class: "muted" }, `${r.user} · ${tx(r.journey_title)}`))),
      h("div", { class: "ld-stats" },
        [[`${pct(r)}%`, `${t("ldJourney")} · ${r.missions_done}/${r.missions_total}`], [r.xp, t("ldXp")], [lastActive(r.last_active), t("ldLast")],
          [`★ ${r.challenges.stars}/${r.challenges.max_stars}`, t("ldChallenges")], [`🔥 ${r.daily.streak}`, t("ldPuzzle")]]
          .map(([value, label]) => h("div", { class: "card ld-stat" }, h("strong", null, String(value)), h("span", { class: "muted" }, label)))),
      h("div", { class: "ld-columns" },
        h("section", { class: "card" }, h("h2", null, "🎯 ", t("ldPersonal")), h("p", { class: "muted" }, t("ldPersonalLead")), save,
          h("hr"), passwordForm),
        h("section", { class: "card" }, h("h2", null, "🗺 ", t("ldLevels")),
          h("ol", { class: "ld-levels" }, (r.levels || []).map((lv) => h("li", null,
            h("strong", null, tx(r.level_titles[lv.id])),
            h("ul", { class: "ld-missions" }, lv.missions.map((m) => h("li", { class: `ld-${m.status}` },
              h("span", { "aria-hidden": "true" }, status[m.status][0]), " ", tx(m.title),
              h("span", { class: "muted" }, ` · ${m.steps_done}/${m.steps_total}`), h("span", { class: "sr-only" }, ` (${status[m.status][1]})`)))))))),
        h("section", { class: "card" }, h("h2", null, "🎯 ", t("ldChallenges")),
          h("ul", { class: "ld-list" }, r.challenge_list.map((c) => h("li", null, `${c.icon} `, tx(c.title),
            h("span", { class: "ld-stars" }, c.attempts ? "★".repeat(c.stars) + "☆".repeat(3 - c.stars) : "–"))))),
        h("section", { class: "card" }, h("h2", null, "🧩 ", t("ldPuzzle")),
          r.daily_days.length ? h("ul", { class: "ld-list" }, r.daily_days.slice().reverse().map((d) => h("li", null, d.date,
            h("span", null, d.won ? `✓ · ${d.mistakes}` : "✗")))) : h("p", { class: "muted" }, t("ldNoDaily"))))));
  }
})();
