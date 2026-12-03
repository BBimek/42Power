(() => {
  "use strict";

  // ------------------------------------------------------------------ UI text
  const UI = {
    en: {
      loading: "Loading…", assistant: "AI assistant", library: "Knowledge library", admin: "Content admin", logout: "Log out",
      workspace: "Workspace", navJourney: "Learning journey", prototypes: "Prototypes", roleAdmin: "Admin", roleLeader: "Leader",
      menu: "Menu", welcomeCrumb: "Your profile", missionCrumb: "Mission",
      loginTitle: "Start your leadership journey", loginLead: "Short missions, real actions and a clear path from day one.",
      username: "Username", password: "Password", login: "Log in", loginHint: "Test login: see README.md",
      welcomeTitle: "Let's tailor your journey", experienceQ: "How much leadership experience do you have?",
      firstTime: "First-time leader", firstTimeText: "I am leading a team for the first time.",
      experienced: "Experienced leader", experiencedText: "I have led teams before, but I am new here.",
      prioritiesQ: "Pick up to 3 topics that matter most to you right now", start: "Start my journey",
      chooseExperience: "Choose your experience first.",
      yourJourney: "Your journey", rank: "Rank", nextRank: "Next rank", maxRank: "Top rank reached",
      missionsDone: "missions done", streakDays: "day streak", level: "Level", locked: "Locked",
      lockedHint: "Finish the required missions of the previous phase to unlock.", completed: "Completed",
      optional: "Optional", recommended: "For you", youAreHere: "You are here", allDoneNext: "Keep using the assistant and library whenever you need them.", retry: "Try again", loadError: "The app could not load your journey.", noJourney: "No journey found.", noJourneyHint: "Add a journey file to config/journeys or create one in the admin view.", adminOnly: "Admin access required", adminOnlyHint: "Log in with the admin account to edit content.", minutes: "min", continueWhere: "Up next",
      allDone: "You have completed the whole journey. Well done!", badges: "Badges", startMission: "Start",
      changeProfile: "Change my focus", resetProgress: "Reset my progress", resetConfirm: "Delete all your progress in this journey?",
      steps: "steps", continue: "Continue", check: "Check", next: "Next", done: "Done", markRead: "I have read it",
      markWatched: "I have watched it", markListened: "I have listened to it", markDone: "Mark as done",
      submitReflection: "Save my reflection", confirmAction: "I did it", submitAnswer: "Submit",
      chars: "characters", hint: "Hint", openLibrary: "Search the library", correct: "Correct!", incorrect: "Not quite.",
      scoreOf: "of", missionComplete: "Mission complete!", xpEarned: "XP earned", newBadge: "New badge",
      levelUnlocked: "New level unlocked", rateMission: "How useful was this mission?", commentPlaceholder: "Optional comment",
      sendRating: "Send and continue", skip: "Skip", backToMap: "Back to the map", alreadyDone: "Completed",
      askAssistant: "Ask the assistant", assistantTitle: "Leadership assistant",
      assistantLead: "Ask anything about the onboarding materials and your uploaded files. Every answer cites its sources.",
      ask: "Ask", questionPlaceholder: "e.g. How do I plan a team workshop?", sources: "Sources",
      modeAi: "Written by AI from the library", modeSearch: "Search answer from the library – set LLM_API_KEY for written answers",
      searching: "Searching the library…", newChat: "New conversation", openSource: "Open source", uploadedFile: "uploaded",
      uploadFiles: "Upload files to the library",
      openFile: "Open", notePlaceholder: "Optional note: what happened?", answerPlaceholder: "Your answer",
      typeArticle: "Article", typeVideo: "Video", typeAudio: "Podcast", typeModule: "Learning module", typeQuiz: "Quiz",
      typeScenario: "Scenario", typeReflect: "Reflect", typeReal_life: "Real-life action", typeDiscovery: "Discovery",
      typeAssistant: "AI assistant", typeWeek: "Card game", navPeople: "My people", navPlay: "Games", weekCrumb: "Week game",
      playWeek: "Play the week", playAgain: "Play again", weekBest: "Your best", weekNotPlayed: "Not played yet",
      weekNeedStar: "Earn at least one star in the week to complete this step.", missingFile: "This file is not in data/raw yet. Run the ingest pipeline.",
      networkError: "Something went wrong. Please try again.",
      adminTitle: "Content admin", adminLead: "Add, edit, move or replace levels, missions and steps. Changes are saved to data/state and override the seed file.",
      save: "Save changes", saved: "Saved.", discard: "Discard changes", resetSeed: "Reset to seed",
      resetSeedConfirm: "Remove all admin changes to this journey?", addLevel: "Add level", addMission: "Add mission",
      addStep: "Add step", remove: "Remove", moveUp: "Move up", moveDown: "Move down", titleCs: "Title (CS)",
      titleEn: "Title (EN)", summaryCs: "Summary (CS)", summaryEn: "Summary (EN)", bodyCs: "Text (CS)", bodyEn: "Text (EN)",
      type: "Type", category: "Topic", audience: "Audience", required: "Required to unlock next level",
      minutesLabel: "Minutes", sourcesLabel: "Source files (data/raw)", advanced: "Other fields (JSON)",
      invalidJson: "Invalid JSON in", newJourney: "Create a new journey", journeyId: "Journey ID (e.g. team-lead-2)",
      copyFrom: "Copy content from", blank: "Blank journey", create: "Create", stats: "Progress & feedback",
      user: "User", xp: "XP", missions: "Missions", streak: "Streak", lastActivity: "Last completion",
      completedBy: "Completed by", rating: "Rating", journey: "Journey", audienceAll: "Everyone",
      unsaved: "You have unsaved changes.", removeConfirm: "Remove this item?"
    },
    cs: {
      loading: "Načítám…", assistant: "AI asistent", library: "Knihovna znalostí", admin: "Správa obsahu", logout: "Odhlásit",
      workspace: "Pracovní prostor", navJourney: "Cesta lídra", prototypes: "Prototypy", roleAdmin: "Správce", roleLeader: "Lídr",
      menu: "Menu", welcomeCrumb: "Váš profil", missionCrumb: "Mise",
      loginTitle: "Začněte svou cestu lídra", loginLead: "Krátké mise, skutečné kroky a jasná cesta od prvního dne.",
      username: "Uživatelské jméno", password: "Heslo", login: "Přihlásit", loginHint: "Testovací přihlášení: viz README.md",
      welcomeTitle: "Přizpůsobme vaši cestu", experienceQ: "Kolik máte zkušeností s vedením lidí?",
      firstTime: "Začínající lídr", firstTimeText: "Vedu tým poprvé.",
      experienced: "Zkušený lídr", experiencedText: "Tým už jsem vedl(a), ale jsem tu nový/á.",
      prioritiesQ: "Vyberte až 3 témata, která jsou pro vás teď nejdůležitější", start: "Začít cestu",
      chooseExperience: "Nejdřív vyberte své zkušenosti.",
      yourJourney: "Vaše cesta", rank: "Hodnost", nextRank: "Další hodnost", maxRank: "Nejvyšší hodnost",
      missionsDone: "splněných misí", streakDays: "dní v řadě", level: "Úroveň", locked: "Zamčeno",
      lockedHint: "Odemkne se po splnění povinných misí předchozí fáze.", completed: "Splněno",
      optional: "Volitelné", recommended: "Pro vás", youAreHere: "Jste tady", allDoneNext: "Asistenta a knihovnu můžete dál používat, kdykoli je budete potřebovat.", retry: "Zkusit znovu", loadError: "Vaši cestu se nepodařilo načíst.", noJourney: "Žádná cesta nenalezena.", noJourneyHint: "Přidejte soubor cesty do config/journeys nebo ji vytvořte ve správě.", adminOnly: "Je potřeba přístup správce", adminOnlyHint: "Pro úpravu obsahu se přihlaste jako admin.", minutes: "min", continueWhere: "Pokračujte",
      allDone: "Dokončili jste celou cestu. Skvělá práce!", badges: "Odznaky", startMission: "Začít",
      changeProfile: "Změnit zaměření", resetProgress: "Smazat můj postup", resetConfirm: "Smazat celý váš postup v této cestě?",
      steps: "kroků", continue: "Pokračovat", check: "Zkontrolovat", next: "Další", done: "Hotovo", markRead: "Přečteno",
      markWatched: "Zhlédnuto", markListened: "Poslechnuto", markDone: "Označit jako hotové",
      submitReflection: "Uložit reflexi", confirmAction: "Udělal(a) jsem to", submitAnswer: "Odeslat",
      chars: "znaků", hint: "Nápověda", openLibrary: "Hledat v knihovně", correct: "Správně!", incorrect: "Tentokrát ne.",
      scoreOf: "z", missionComplete: "Mise splněna!", xpEarned: "získaných XP", newBadge: "Nový odznak",
      levelUnlocked: "Odemčena nová úroveň", rateMission: "Jak užitečná pro vás mise byla?", commentPlaceholder: "Komentář (nepovinné)",
      sendRating: "Odeslat a pokračovat", skip: "Přeskočit", backToMap: "Zpět na mapu", alreadyDone: "Splněno",
      askAssistant: "Zeptat se asistenta", assistantTitle: "Asistent pro lídry",
      assistantLead: "Ptejte se na cokoli z onboardingových materiálů i nahraných souborů. Každá odpověď uvádí zdroje.",
      ask: "Zeptat se", questionPlaceholder: "např. Jak naplánovat týmový workshop?", sources: "Zdroje",
      modeAi: "Napsala AI z knihovny", modeSearch: "Odpověď z vyhledávání v knihovně – pro psané odpovědi nastavte LLM_API_KEY",
      searching: "Hledám v knihovně…", newChat: "Nová konverzace", openSource: "Otevřít zdroj", uploadedFile: "nahráno",
      uploadFiles: "Nahrát soubory do knihovny",
      openFile: "Otevřít", notePlaceholder: "Poznámka (nepovinné): jak to proběhlo?", answerPlaceholder: "Vaše odpověď",
      typeArticle: "Článek", typeVideo: "Video", typeAudio: "Podcast", typeModule: "Výukový modul", typeQuiz: "Kvíz",
      typeScenario: "Situace", typeReflect: "Reflexe", typeReal_life: "Akce v praxi", typeDiscovery: "Pátrání",
      typeAssistant: "AI asistent", typeWeek: "Karetní hra", navPeople: "Moji lidé", navPlay: "Hry", weekCrumb: "Hra týdne",
      playWeek: "Hrát týden", playAgain: "Hrát znovu", weekBest: "Váš nejlepší výsledek", weekNotPlayed: "Zatím nehráno",
      weekNeedStar: "K dokončení tohoto kroku získejte v týdnu aspoň jednu hvězdu.", missingFile: "Soubor zatím není v data/raw. Spusťte ingest pipeline.",
      networkError: "Něco se pokazilo. Zkuste to prosím znovu.",
      adminTitle: "Správa obsahu", adminLead: "Přidávejte, upravujte, přesouvejte a nahrazujte úrovně, mise a kroky. Změny se ukládají do data/state a mají přednost před výchozím souborem.",
      save: "Uložit změny", saved: "Uloženo.", discard: "Zahodit změny", resetSeed: "Obnovit výchozí obsah",
      resetSeedConfirm: "Odstranit všechny úpravy této cesty?", addLevel: "Přidat úroveň", addMission: "Přidat misi",
      addStep: "Přidat krok", remove: "Odebrat", moveUp: "Posunout nahoru", moveDown: "Posunout dolů", titleCs: "Název (CS)",
      titleEn: "Název (EN)", summaryCs: "Shrnutí (CS)", summaryEn: "Shrnutí (EN)", bodyCs: "Text (CS)", bodyEn: "Text (EN)",
      type: "Typ", category: "Téma", audience: "Pro koho", required: "Povinné pro odemčení další úrovně",
      minutesLabel: "Minuty", sourcesLabel: "Zdrojové soubory (data/raw)", advanced: "Další pole (JSON)",
      invalidJson: "Neplatný JSON v", newJourney: "Vytvořit novou cestu", journeyId: "ID cesty (např. team-lead-2)",
      copyFrom: "Zkopírovat obsah z", blank: "Prázdná cesta", create: "Vytvořit", stats: "Postup a zpětná vazba",
      user: "Uživatel", xp: "XP", missions: "Mise", streak: "Série", lastActivity: "Poslední splnění",
      completedBy: "Splnilo", rating: "Hodnocení", journey: "Cesta", audienceAll: "Všichni",
      unsaved: "Máte neuložené změny.", removeConfirm: "Opravdu odebrat?"
    }
  };

  const STEP_ICONS = { article: "📄", video: "🎬", audio: "🎧", module: "📚", quiz: "❓", scenario: "🎭",
    reflect: "✍️", real_life: "🤝", discovery: "🔎", assistant: "🤖", week: "🎴" };
  const MAIN_STEP_FIELDS = ["id", "type", "title", "xp", "body", "sources"];
  const BODY_TYPES = new Set(["article", "video", "audio", "module", "real_life", "discovery"]);

  // ------------------------------------------------------------------ state
  const S = {
    session: null, lang: storageGet("lh-lang") || "en", journeyId: storageGet("lh-journey") || "",
    journeys: [], journey: null, summary: null, categories: [], player: null, chat: [],
    admin: { draft: null, dirty: false, documents: null, stats: null }
  };
  const $view = () => document.getElementById("view");

  function storageGet(key) { try { return localStorage.getItem(key); } catch { return null; } }
  function storageSet(key, value) { try { localStorage.setItem(key, value); } catch { /* ignore */ } }
  const t = (key) => (UI[S.lang] && UI[S.lang][key]) || UI.en[key] || key;
  const tx = (value) => (value && typeof value === "object") ? (value[S.lang] || value.en || value.cs || "") : (value || "");
  // Extra screens registered by other scripts (web/js/play.js): route name -> render(arg).
  const VIEWS = {};

  function h(tag, attrs, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs || {})) {
      if (value === null || value === undefined || value === false) continue;
      if (key === "class") node.className = value;
      else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
      else if (key === "text") node.textContent = value;
      else node.setAttribute(key, value === true ? "" : value);
    }
    for (const child of children.flat(Infinity)) {
      if (child === null || child === undefined || child === false) continue;
      node.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
    return node;
  }

  function richText(text) {
    const blocks = String(text || "").split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
    return blocks.map((block) => {
      const lines = block.split("\n");
      if (lines.every((l) => /^\s*[-•*]\s+/.test(l))) {
        return h("ul", null, lines.map((l) => h("li", null, l.replace(/^\s*[-•*]\s+/, ""))));
      }
      return h("p", null, block);
    });
  }

  function toast(message, ms = 2600) {
    const el = document.getElementById("toast");
    el.textContent = message;
    el.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => { el.hidden = true; }, ms);
  }

  async function api(method, url, body) {
    const options = { method, headers: {}, credentials: "same-origin" };
    if (body !== undefined) {
      options.headers["Content-Type"] = "application/json";
      options.body = JSON.stringify(body);
    }
    const response = await fetch(url, options);
    let data = null;
    try { data = await response.json(); } catch { /* empty body */ }
    if (!response.ok) {
      const error = new Error((data && data.error) || t("networkError"));
      error.status = response.status;
      throw error;
    }
    return data;
  }

  // ------------------------------------------------------------------ boot & routing
  async function boot() {
    document.getElementById("langToggle").addEventListener("click", () => {
      S.lang = S.lang === "en" ? "cs" : "en";
      storageSet("lh-lang", S.lang);
      render();
    });
    document.getElementById("logoutButton").addEventListener("click", async () => {
      await api("POST", "/api/logout").catch(() => null);
      S.session = null;
      S.shellLang = null;
      location.hash = "#/login";
    });
    window.addEventListener("hashchange", render);
    window.addEventListener("beforeunload", (event) => {
      if (S.admin.dirty) { event.preventDefault(); event.returnValue = ""; }
    });
    try {
      S.session = await api("GET", "/api/session");
      await loadJourney();
    } catch (err) {
      if (err.status !== 401) return renderLoadError(err);
      S.session = null;
    }
    render();
  }

  function renderLoadError(err) {
    // Keep the app shell (navigation, log out) when the session is known.
    if (S.session) {
      document.body.classList.remove("guest");
      document.getElementById("adminLink").hidden = S.session.role !== "admin";
      updateShell("journey");
    }
    show(h("div", { class: "state-panel", role: "alert" },
      h("span", { style: "font-size:40px", "aria-hidden": "true" }, "⚠️"),
      h("strong", null, t("loadError")), h("span", { class: "muted" }, err.message),
      h("button", { class: "btn", type: "button", onclick: () => location.reload() }, t("retry"))));
  }

  async function loadJourney() {
    const [journeys, categories] = await Promise.all([api("GET", "/api/journeys"), api("GET", "/api/categories")]);
    S.journeys = journeys;
    S.categories = categories;
    if (!journeys.some((j) => j.id === S.journeyId)) S.journeyId = (journeys.find((j) => j.id === "new-leader") || journeys[0] || {}).id || "";
    if (!S.journeyId) { S.journey = null; S.summary = null; return; }
    const id = encodeURIComponent(S.journeyId);
    [S.journey, S.summary] = await Promise.all([api("GET", `/api/journeys/${id}`), api("GET", `/api/journeys/${id}/progress`)]);
  }

  function route() {
    const [name, arg] = location.hash.replace(/^#\/?/, "").split("/");
    return { name: name || "journey", arg: arg ? decodeURIComponent(arg) : "" };
  }

  function render() {
    document.documentElement.lang = S.lang;
    document.getElementById("langToggle").textContent = S.lang === "en" ? "CS" : "EN";
    document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = t(el.dataset.i18n); });
    const { name, arg } = route();
    document.body.classList.toggle("guest", !S.session);
    if (!S.session) return renderLogin();
    document.getElementById("adminLink").hidden = S.session.role !== "admin";
    updateShell(name);
    updateHud();
    if (name !== "admin" && S.admin.dirty) { /* keep draft; user can come back */ }
    if (name === "admin" && S.session.role !== "admin") {
      return show(h("div", { class: "state-panel", role: "alert" }, h("span", { style: "font-size:40px", "aria-hidden": "true" }, "🔐"),
        h("strong", null, t("adminOnly")), h("span", { class: "muted" }, t("adminOnlyHint")),
        h("a", { class: "btn", href: "#/journey" }, t("backToMap"))));
    }
    if (!S.journey) {
      return show(h("div", { class: "state-panel" }, h("span", { style: "font-size:40px", "aria-hidden": "true" }, "🗺️"),
        h("strong", null, t("noJourney")), h("span", { class: "muted" }, t("noJourneyHint"))));
    }
    if (name === "admin") return renderAdmin();
    if (!S.summary.profile || !S.summary.profile.experience || name === "welcome") return renderWelcome();
    if (name === "mission" && arg) return renderMission(arg);
    if (VIEWS[name]) return VIEWS[name](arg);
    if (name === "assistant") return renderAssistant();
    return renderMap();
  }

  function show(...nodes) {
    const view = $view();
    view.replaceChildren(...nodes);
    view.focus({ preventScroll: true });
  }

  function updateShell(name) {
    const section = { assistant: "assistant", admin: "admin", people: "people", play: "play", week: "play", speed: "play", drive: "play", duty: "play", academy: "play", library: "library" }[name] || "journey";
    document.querySelectorAll(".nav-link[data-route]").forEach((link) => {
      const active = link.dataset.route === section;
      link.classList.toggle("active", active);
      if (active) link.setAttribute("aria-current", "page"); else link.removeAttribute("aria-current");
    });
    const crumbKey = { assistant: "assistant", admin: "admin", welcome: "welcomeCrumb", mission: "missionCrumb",
      people: "navPeople", week: "weekCrumb", play: "navPlay", speed: "navPlay", drive: "navPlay", duty: "navPlay", academy: "navPlay", library: "library" }[name] || "navJourney";
    document.getElementById("crumb").textContent = t(crumbKey);
    document.getElementById("userName").textContent = S.session.user;
    document.getElementById("userRole").textContent = t(S.session.role === "admin" ? "roleAdmin" : "roleLeader");
    document.getElementById("userAvatar").textContent = (S.session.user || "?").charAt(0).toUpperCase();
    document.querySelector("[data-shell-menu]").setAttribute("aria-label", t("menu"));
    if (S.shellLang !== S.lang) {  // first render after login, or language switch: refresh prototype links
      S.shellLang = S.lang;
      document.dispatchEvent(new Event("leaderhub:session"));
    }
  }

  function updateHud() {
    const s = S.summary || { xp: 0, streak: 0, badges: {} };
    document.querySelector("#hudXp b").textContent = s.xp;
    document.querySelector("#hudStreak b").textContent = s.streak;
    document.querySelector("#hudBadges b").textContent = Object.keys(s.badges || {}).length;
  }

  // ------------------------------------------------------------------ login & profile
  function renderLogin() {
    const error = h("p", { class: "error-text", role: "alert" });
    const user = h("input", { class: "input", id: "username", autocomplete: "username", required: true });
    const pass = h("input", { class: "input", id: "password", type: "password", autocomplete: "current-password", required: true });
    const form = h("form", { class: "card login-card stack", onsubmit: async (event) => {
      event.preventDefault();
      error.textContent = "";
      try {
        S.session = await api("POST", "/api/login", { username: user.value, password: pass.value });
        S.session = await api("GET", "/api/session");
        await loadJourney();
        location.hash = "#/journey";
        render();
      } catch (err) { error.textContent = err.message; }
    } },
      h("div", { class: "login-brand" }, h("span", { class: "brand-mark", "aria-hidden": "true" }, "L"),
        h("span", { class: "brand-name" }, "leader", h("span", null, "hub"))),
      h("h1", null, t("loginTitle")),
      h("p", { class: "muted" }, t("loginLead")),
      h("div", null, h("label", { class: "field", for: "username" }, t("username")), user,
        h("label", { class: "field", for: "password" }, t("password")), pass),
      error,
      h("button", { class: "btn btn-block", type: "submit" }, t("login")),
      h("p", { class: "muted" }, t("loginHint")),
      h("button", { class: "btn btn-secondary btn-small", type: "button",
        onclick: () => { S.lang = S.lang === "en" ? "cs" : "en"; storageSet("lh-lang", S.lang); render(); } },
      S.lang === "en" ? "Čeština" : "English"),
      h("p", { class: "duck-note" }, "🦆 the rubber duck has approved this message"));
    show(h("div", { class: "login-wrap" },
      h("section", { class: "login-intro" },
        h("p", { class: "eyebrow" }, "Leader Hub"),
        h("p", { class: "login-claim" }, S.lang === "cs" ? "Veďte s jistotou " : "Lead with confidence ",
          h("span", null, S.lang === "cs" ? "od prvního dne." : "from day one."))),
      form));
  }

  function renderWelcome() {
    const profile = { experience: S.summary.profile.experience || "", priorities: [...(S.summary.profile.priorities || [])] };
    const error = h("p", { class: "error-text", role: "alert" });
    const choice = (value, title, text, icon) => h("button", { class: "choice", type: "button",
      "aria-pressed": String(profile.experience === value),
      onclick: (event) => {
        profile.experience = value;
        event.currentTarget.parentElement.querySelectorAll(".choice").forEach((c) => c.setAttribute("aria-pressed", "false"));
        event.currentTarget.setAttribute("aria-pressed", "true");
      } }, h("span", { style: "font-size:28px", "aria-hidden": "true" }, icon), h("strong", null, title), h("span", { class: "muted" }, text));
    const chips = S.categories.map((cat) => h("button", { class: "topic-chip", type: "button",
      "aria-pressed": String(profile.priorities.includes(cat.id)),
      onclick: (event) => {
        const index = profile.priorities.indexOf(cat.id);
        if (index >= 0) profile.priorities.splice(index, 1);
        else if (profile.priorities.length < 3) profile.priorities.push(cat.id);
        event.currentTarget.parentElement.querySelectorAll(".topic-chip").forEach((chip, i) =>
          chip.setAttribute("aria-pressed", String(profile.priorities.includes(S.categories[i].id))));
      } }, tx(cat.name)));
    show(h("section", { class: "card stack", style: "max-width:760px;margin:0 auto" },
      h("p", { class: "eyebrow" }, tx(S.journey.title)),
      h("h1", null, t("welcomeTitle")),
      h("h2", { style: "font-size:1.05rem" }, t("experienceQ")),
      h("div", { class: "choice-grid" }, choice("first_time", t("firstTime"), t("firstTimeText"), "🌱"),
        choice("experienced", t("experienced"), t("experiencedText"), "🧗")),
      h("h2", { style: "font-size:1.05rem" }, t("prioritiesQ")),
      h("div", { class: "topic-chips" }, chips),
      error,
      h("button", { class: "btn", type: "button", onclick: async () => {
        if (!profile.experience) { error.textContent = t("chooseExperience"); return; }
        try {
          S.summary = await api("PUT", `/api/journeys/${encodeURIComponent(S.journeyId)}/profile`, profile);
          location.hash = "#/journey";
          render();
        } catch (err) { error.textContent = err.message; }
      } }, t("start"))));
  }

  // ------------------------------------------------------------------ journey map
  function missionById(id) {
    for (const level of S.journey.levels) for (const mission of level.missions || []) if (mission.id === id) return { level, mission };
    return null;
  }
  function missionState(id) {
    for (const level of S.summary.levels) for (const m of level.missions) if (m.id === id) return m;
    return null;
  }
  function nextMission() {
    for (const level of S.summary.levels) {
      if (!level.unlocked) continue;
      const pick = level.missions.find((m) => m.status === "available" && m.recommended) || level.missions.find((m) => m.status === "available");
      if (pick) return pick;
    }
    return null;
  }

  function renderMap() {
    const s = S.summary;
    const rank = s.rank;
    const rankPct = rank.next_xp ? Math.round(100 * (s.xp - rank.xp) / (rank.next_xp - rank.xp)) : 100;
    const next = nextMission();
    const levelsById = Object.fromEntries(s.levels.map((l) => [l.id, l]));

    const journeySelect = S.journeys.length > 1 ? h("select", { class: "input", style: "max-width:260px;margin-top:10px",
      "aria-label": t("journey"), onchange: async (event) => {
        S.journeyId = event.target.value; storageSet("lh-journey", S.journeyId); await loadJourney(); render();
      } }, S.journeys.map((j) => h("option", { value: j.id, selected: j.id === S.journeyId }, tx(j.title)))) : null;

    const hero = h("section", { class: "journey-hero" },
      h("p", { class: "eyebrow" }, t("yourJourney")),
      h("h1", null, tx(S.journey.title), h("span", { class: "accent" }, ` · ${tx(rank.title)}`)),
      h("p", { class: "hero-copy" }, tx(S.journey.description)),
      journeySelect,
      h("div", { class: "rank-row" },
        h("strong", null, `${t("rank")}: ${tx(rank.title)}`),
        h("span", null, rank.next_xp ? `${s.xp} / ${rank.next_xp} XP → ${tx(rank.next_title)}` : t("maxRank"))),
      h("div", { class: "rank-bar", role: "progressbar", "aria-label": t("rank"), "aria-valuenow": String(rankPct), "aria-valuemin": "0", "aria-valuemax": "100" },
        h("span", { style: `width:${rankPct}%` })),
      h("span", { class: "hero-meta" }, `${s.missions_done} / ${s.missions_total} ${t("missionsDone")} · 🔥 ${s.streak} ${t("streakDays")}`));

    const statusIcon = (status) => ({ completed: "✓", locked: "🔒" }[status]);
    const levels = S.journey.levels.map((level, li) => {
      const state = levelsById[level.id] || { unlocked: false, missions: [] };
      const visible = (level.missions || []).filter((m) => state.missions.some((x) => x.id === m.id));
      const done = state.missions.filter((m) => m.status === "completed").length;
      // A phase label such as "Week 1" replaces the plain "Level N" when the journey gives one.
      const label = level.label ? tx(level.label) : `${t("level")} ${li + 1}`;
      return h("section", { class: `level ${state.unlocked ? "" : "locked"} ${state.completed ? "done" : ""}`, "aria-label": label },
        h("div", { class: "level-header" },
          h("span", { class: "milestone", "aria-hidden": "true" }, h("small", null, state.unlocked ? (level.icon || "") : "🔒"), level.anytime ? "∞" : `${li + 1}`),
          h("div", { class: "level-copy" },
            h("p", { class: "eyebrow" }, `${label} · ${done}/${state.missions.length}${state.completed ? " · ✓ " + t("completed") : ""}`),
            h("h2", null, tx(level.title)),
            h("p", null, state.unlocked ? tx(level.description) : t("lockedHint")))),
        h("ol", { class: "route" }, visible.map((mission) => {
          const ms = state.missions.find((x) => x.id === mission.id);
          const isCurrent = next && next.id === mission.id;
          const typeIcon = STEP_ICONS[(mission.steps.find((st) => st.type !== "article") || mission.steps[0] || {}).type] || "▶";
          const stateLabel = ms.status === "locked" ? t("locked") : ms.status === "completed" ? t("completed") : isCurrent ? t("youAreHere") : t("startMission");
          return h("li", { class: `stop ${ms.status} ${isCurrent ? "current" : ""}` },
            h("button", { class: "node", type: "button", "aria-label": `${tx(mission.title)} – ${stateLabel}`, disabled: ms.status === "locked",
              onclick: () => { location.hash = `#/mission/${encodeURIComponent(mission.id)}`; } },
              h("span", { "aria-hidden": "true" }, statusIcon(ms.status) || typeIcon)),
            h(ms.status === "locked" ? "div" : "a", { class: "stop-card", href: ms.status === "locked" ? null : `#/mission/${encodeURIComponent(mission.id)}`, tabindex: "-1", "aria-hidden": "true" },
              isCurrent ? h("span", { class: "here" }, "📍 ", t("youAreHere")) : null,
              h("strong", null, tx(mission.title)),
              h("span", { class: "meta" }, `${ms.steps_done}/${ms.steps_total} ${t("steps")} · ${mission.estimated_minutes || 5} ${t("minutes")}`),
              h("span", { class: "tags" },
                ms.recommended ? h("span", { class: "tag tag-green" }, "★ ", t("recommended")) : null,
                mission.required === false ? h("span", { class: "tag tag-grey" }, t("optional")) : null)));
        })));
    });

    const nextMissionData = next && missionById(next.id).mission;
    const nextCard = h("section", { class: "next-card", "aria-labelledby": "nextTitle" },
      h("div", { class: "next-copy" },
        h("p", { class: "eyebrow" }, t("continueWhere")),
        next ? [h("h2", { id: "nextTitle" }, tx(nextMissionData.title)),
          h("p", { class: "muted" }, `${next.steps_done}/${next.steps_total} ${t("steps")} · ${nextMissionData.estimated_minutes || 5} ${t("minutes")} · ${tx(nextMissionData.summary)}`)]
          : [h("h2", { id: "nextTitle" }, "🏁 ", t("allDone")), h("p", { class: "muted" }, t("allDoneNext"))]),
      next ? h("a", { class: "btn", href: `#/mission/${encodeURIComponent(next.id)}` }, next.steps_done ? t("continue") : t("startMission"), " →")
        : h("a", { class: "btn", href: "#/assistant" }, t("askAssistant")));

    const badgeCard = h("section", { class: "card" }, h("h2", { class: "card-title" }, t("badges")),
      h("div", { class: "award-grid" }, (S.journey.badges || []).map((badge) => {
        const earned = Boolean(s.badges[badge.id]);
        return h("div", { class: `award ${earned ? "" : "locked"}`, title: tx(badge.description) },
          h("div", { class: "award-icon", "aria-hidden": "true" }, badge.icon || "🏅"),
          h("div", null, tx(badge.title)), h("span", { class: "sr-only" }, earned ? t("completed") : t("locked")));
      })));

    const tools = h("section", { class: "card stack" },
      h("a", { class: "btn btn-dark btn-block", href: "#/assistant" }, "✦ ", t("askAssistant")),
      h("div", { class: "btn-row" },
        h("a", { class: "btn btn-secondary btn-small", href: "#/welcome" }, t("changeProfile")),
        h("button", { class: "btn btn-danger btn-small", type: "button", onclick: async () => {
          if (!confirm(t("resetConfirm"))) return;
          S.summary = await api("DELETE", `/api/journeys/${encodeURIComponent(S.journeyId)}/progress`);
          render();
        } }, t("resetProgress"))));

    show(h("div", { class: "grid-2" }, h("div", { class: "map-main" }, hero, nextCard, levels), h("aside", { class: "stack" }, badgeCard, tools)));
  }

  // ------------------------------------------------------------------ mission player
  function renderMission(missionId) {
    const found = missionById(missionId);
    const state = missionState(missionId);
    if (!found || !state || state.status === "locked") { location.hash = "#/journey"; return; }
    if (!S.player || S.player.missionId !== missionId) {
      const firstOpen = found.mission.steps.findIndex((st) => !S.summary.completed_steps[`${missionId}/${st.id}`]);
      S.player = { missionId, index: firstOpen < 0 ? 0 : firstOpen, gained: 0, badges: [], levels: [], missionDone: false, input: {}, result: null };
    }
    const p = S.player;
    const mission = found.mission;
    const step = mission.steps[p.index];
    const total = mission.steps.length;
    const doneCount = mission.steps.filter((st) => S.summary.completed_steps[`${missionId}/${st.id}`]).length;
    const prior = S.summary.completed_steps[`${missionId}/${step.id}`];

    const top = h("div", { class: "player-top" },
      h("button", { class: "close-btn", type: "button", "aria-label": t("backToMap"), onclick: () => { S.player = null; location.hash = "#/journey"; } }, "×"),
      h("div", { class: "progress-bar", role: "progressbar", "aria-label": t("steps"), "aria-valuenow": String(doneCount), "aria-valuemin": "0", "aria-valuemax": String(total) },
        h("span", { style: `width:${Math.round(100 * doneCount / total)}%` })),
      h("span", { class: "muted" }, `${p.index + 1}/${total}`));

    const card = h("article", { class: "card step-body" },
      h("p", { class: "eyebrow" }, tx(mission.title)),
      h("span", { class: "step-type" }, STEP_ICONS[step.type] || "", " ", t("type" + step.type[0].toUpperCase() + step.type.slice(1)),
        " · +", String(step.xp || 10), " XP", prior ? h("span", { class: "tag tag-green" }, "✓ " + t("alreadyDone")) : null),
      h("h1", { style: "font-size:1.45rem;margin-top:6px" }, tx(step.title)),
      stepContent(step, p, prior),
      feedbackBar(step, p, mission));
    show(h("div", { class: "player" }, top, card));
  }

  function sourcesFor(step) {
    const docs = (step.sources || []).map((name) => ({ name, doc: S.journey.documents[name] }));
    const wanted = S.lang.toUpperCase();
    return docs.sort((a, b) => Number((b.doc && (b.doc.languages || []).includes(wanted)) || 0) - Number((a.doc && (a.doc.languages || []).includes(wanted)) || 0));
  }

  function mediaBlock(entry) {
    const { name, doc } = entry;
    if (!doc) return h("p", { class: "muted" }, `${name}: ${t("missingFile")}`);
    if (doc.file_type === "VIDEO") return h("div", { class: "media-frame" }, h("video", { controls: true, preload: "metadata", src: doc.media_url, title: doc.title }));
    if (doc.file_type === "AUDIO") return h("div", { class: "media-frame" }, h("audio", { controls: true, preload: "metadata", src: doc.media_url, title: doc.title }));
    if (doc.file_type === "IMAGE") return h("div", { class: "media-frame image" }, h("img", { src: doc.media_url, alt: doc.title, loading: "lazy" }));
    return null;
  }

  function sourceLinks(entries) {
    const links = entries.filter((e) => e.doc && !["VIDEO", "AUDIO", "IMAGE"].includes(e.doc.file_type));
    if (!links.length) return null;
    return h("div", { class: "source-list" }, links.map(({ doc }) =>
      h("a", { class: "source", href: doc.media_url, target: "_blank", rel: "noopener" },
        h("span", { class: "fmt" }, doc.file_format), h("span", { style: "flex:1" }, doc.title),
        h("span", { class: "muted" }, (doc.languages || []).join("/")), h("span", { "aria-hidden": "true" }, "↗"))));
  }

  function stepContent(step, p, prior) {
    const parts = [];
    const entries = sourcesFor(step);
    if (step.body) parts.push(richText(tx(step.body)));
    if (["video", "audio", "module", "article"].includes(step.type)) {
      const media = step.type === "video" || step.type === "audio"
        ? entries.filter((e) => !e.doc || ["VIDEO", "AUDIO"].includes(e.doc.file_type)).slice(0, 1).map(mediaBlock)
        : entries.filter((e) => e.doc && e.doc.file_type === "IMAGE").slice(0, 1).map(mediaBlock);
      parts.push(media, sourceLinks(entries));
    } else if (entries.length) {
      parts.push(sourceLinks(entries));
    }

    if (step.type === "quiz") {
      p.input.answers = p.input.answers || (prior && prior.data && !p.result ? [] : []);
      step.questions.forEach((question, qi) => {
        const fb = p.result && p.result.result.feedback[qi];
        parts.push(h("fieldset", { class: "question", style: "border:0;padding:0;margin:0" },
          h("legend", { style: "font-weight:700" }, `${qi + 1}. ${tx(question.question)}`),
          h("div", { class: "options" }, question.options.map((option, oi) => {
            let cls = "option";
            if (fb) cls += oi === fb.correct_index ? " correct" : (p.input.answers[qi] === oi ? " wrong" : "");
            return h("button", { class: cls, type: "button", disabled: Boolean(fb), "aria-pressed": String(p.input.answers[qi] === oi),
              onclick: () => { p.input.answers[qi] = oi; renderMission(p.missionId); } }, tx(option));
          })),
          fb && fb.explanation ? h("div", { class: "explanation" }, (fb.correct ? "✅ " : "💡 ") + tx(fb.explanation)) : null));
      });
    }

    if (step.type === "scenario") {
      parts.push(h("div", { class: "explanation", style: "font-size:1rem" }, richText(tx(step.situation))));
      const fb = p.result && p.result.result.feedback[0];
      parts.push(h("div", { class: "options" }, step.choices.map((choice, ci) => {
        let cls = "option";
        if (fb) cls += ci === fb.best_index ? " correct" : (ci === p.input.choice ? " wrong" : "");
        return h("button", { class: cls, type: "button", disabled: Boolean(fb), "aria-pressed": String(p.input.choice === ci),
          onclick: () => { p.input.choice = ci; renderMission(p.missionId); } }, tx(choice.text));
      })));
      if (fb) parts.push(h("div", { class: "explanation" }, tx(fb.feedback)));
    }

    if (step.type === "reflect") {
      const min = step.min_chars || 40;
      const saved = prior && prior.data && prior.data.text;
      const counter = h("small", { class: "muted" });
      const area = h("textarea", { class: "input", "aria-label": tx(step.prompt), oninput: (event) => {
        p.input.text = event.target.value; counter.textContent = `${event.target.value.trim().length} / ${min} ${t("chars")}`;
      } });
      area.value = p.input.text ?? saved ?? "";
      counter.textContent = `${area.value.trim().length} / ${min} ${t("chars")}`;
      parts.push(h("p", { style: "font-weight:600" }, tx(step.prompt)), area, counter);
    }

    if (step.type === "real_life") {
      p.input.checks = p.input.checks || [];
      if ((step.checklist || []).length) {
        parts.push(h("ul", { class: "checklist" }, step.checklist.map((item, i) => h("li", null, h("label", null,
          h("input", { type: "checkbox", checked: Boolean(p.input.checks[i]) || Boolean(prior),
            onchange: (event) => { p.input.checks[i] = event.target.checked; } }), h("span", null, tx(item)))))));
      }
      const note = h("textarea", { class: "input", placeholder: t("notePlaceholder"), style: "min-height:70px",
        oninput: (event) => { p.input.note = event.target.value; } });
      note.value = p.input.note ?? (prior && prior.data && prior.data.note) ?? "";
      parts.push(note);
    }

    if (step.type === "discovery") {
      const input = h("input", { class: "input", placeholder: t("answerPlaceholder"), "aria-label": t("answerPlaceholder"),
        oninput: (event) => { p.input.answer = event.target.value; } });
      input.value = p.input.answer ?? (prior && prior.data && prior.data.answer) ?? "";
      const hint = h("p", { class: "explanation", hidden: true }, tx(step.answer_hint));
      parts.push(input, h("div", { class: "btn-row" },
        step.answer_hint ? h("button", { class: "btn btn-secondary btn-small", type: "button", onclick: () => { hint.hidden = false; } }, "💡 ", t("hint")) : null,
        h("a", { class: "btn btn-secondary btn-small", href: "/web/#/library", target: "_blank", rel: "noopener" }, "🔎 ", t("openLibrary"))), hint);
    }

    if (step.type === "assistant") {
      parts.push(miniChat(tx(step.prompt), (answered) => { p.input.asked = answered; }));
    }

    if (step.type === "week") {
      const best = prior && prior.data ? prior.data.stars : null;
      parts.push(h("div", { class: "week-launch" },
        h("div", { class: "week-launch-cards", "aria-hidden": "true" }, h("span", null, "🎴"), h("span", null, "🤝"), h("span", null, "🏭")),
        h("div", null,
          h("p", { class: "muted" }, best ? `${t("weekBest")}: ${"★".repeat(best)}${"☆".repeat(3 - best)}` : t("weekNotPlayed")),
          h("a", { class: "btn", href: `#/week/${encodeURIComponent(step.week)}?m=${encodeURIComponent(p.missionId)}` },
            "▶ ", prior ? t("playAgain") : t("playWeek")))));
    }
    return h("div", null, parts);
  }

  function completeLabel(step) {
    return { article: t("markRead"), video: t("markWatched"), audio: t("markListened"), module: t("markDone"),
      quiz: t("check"), scenario: t("check"), reflect: t("submitReflection"), real_life: t("confirmAction"),
      discovery: t("submitAnswer"), assistant: t("markDone") }[step.type] || t("done");
  }

  function submissionFor(step, p) {
    switch (step.type) {
      case "quiz": return { answers: step.questions.map((_, i) => (Number.isInteger(p.input.answers[i]) ? p.input.answers[i] : null)) };
      case "scenario": return { choice: p.input.choice };
      case "reflect": return { text: p.input.text ?? "" };
      case "real_life": return { confirmed: true, note: p.input.note || "" };
      case "discovery": return { answer: p.input.answer || "" };
      default: return {};
    }
  }

  function feedbackBar(step, p, mission) {
    const error = h("p", { class: "error-text", role: "alert" });
    const goNext = () => {
      p.result = null; p.input = {};
      if (p.index + 1 < mission.steps.length) { p.index += 1; renderMission(p.missionId); window.scrollTo(0, 0); }
      else finishMission(mission);
    };
    if (p.result) {
      const r = p.result.result;
      const good = r.perfect || r.score === null;
      const text = r.max_score !== null && r.max_score !== undefined
        ? `${good ? t("correct") : t("incorrect")} ${r.score} ${t("scoreOf")} ${r.max_score} · +${p.result.xp_gained} XP`
        : `+${p.result.xp_gained} XP`;
      return h("div", { class: `feedback-bar ${good ? "" : "bad"}` }, h("p", null, h("strong", null, text)),
        !good ? h("button", { class: "btn btn-secondary", type: "button", onclick: () => { p.result = null; p.input = {}; renderMission(p.missionId); } }, "↺") : null,
        h("button", { class: "btn", type: "button", onclick: goNext }, t("continue")));
    }
    const prior = S.summary.completed_steps[`${p.missionId}/${step.id}`];
    if (step.type === "week") {
      return h("div", { class: "btn-row" }, prior
        ? h("button", { class: "btn btn-secondary", type: "button", onclick: goNext }, t("next"))
        : h("p", { class: "muted" }, t("weekNeedStar")));
    }
    const submit = h("button", { class: "btn", type: "button", onclick: async () => {
      error.textContent = "";
      if (step.type === "assistant" && !p.input.asked && !prior) { error.textContent = t("askAssistant") + " ↑"; return; }
      submit.disabled = true;
      try {
        const outcome = await api("POST", `/api/journeys/${encodeURIComponent(S.journeyId)}/steps`,
          { mission_id: p.missionId, step_id: step.id, submission: submissionFor(step, p) });
        S.summary = outcome.summary;
        p.gained += outcome.xp_gained;
        p.badges.push(...outcome.new_badges);
        p.levels.push(...outcome.levels_unlocked);
        p.missionDone = p.missionDone || outcome.mission_completed;
        updateHud();
        if (["quiz", "scenario"].includes(step.type)) { p.result = outcome; renderMission(p.missionId); }
        else { if (outcome.xp_gained) toast(`+${outcome.xp_gained} XP ⚡`); goNext(); }
      } catch (err) {
        error.textContent = err.message;
        submit.disabled = false;
      }
    } }, completeLabel(step));
    return h("div", null, error, h("div", { class: "btn-row" }, submit,
      prior && !["quiz", "scenario"].includes(step.type) ? h("button", { class: "btn btn-secondary", type: "button", onclick: goNext }, t("next")) : null,
      prior && ["quiz", "scenario"].includes(step.type) ? h("button", { class: "btn btn-secondary", type: "button", onclick: goNext }, t("skip")) : null));
  }

  function finishMission(mission) {
    const p = S.player;
    const overlay = document.getElementById("overlay");
    let rating = 0;
    const stars = h("div", { class: "stars", role: "group", "aria-label": t("rateMission") }, [1, 2, 3, 4, 5].map((n) =>
      h("button", { class: "star", type: "button", "aria-label": `${n}/5`, "aria-pressed": "false", onclick: () => {
        rating = n;
        stars.querySelectorAll(".star").forEach((s, i) => s.setAttribute("aria-pressed", String(i < n)));
      } }, "★")));
    const comment = h("textarea", { class: "input", placeholder: t("commentPlaceholder"), style: "min-height:60px" });
    const close = async (send) => {
      if (send && rating) {
        await api("POST", `/api/journeys/${encodeURIComponent(S.journeyId)}/feedback`,
          { mission_id: mission.id, rating, comment: comment.value }).catch(() => null);
      }
      overlay.hidden = true; overlay.replaceChildren();
      S.player = null;
      location.hash = "#/journey";
    };
    const badgeById = Object.fromEntries((S.journey.badges || []).map((b) => [b.id, b]));
    const levelById = Object.fromEntries(S.journey.levels.map((l) => [l.id, l]));
    const colors = ["#78faae", "#f6b93b", "#0e3a2f", "#ff7a45", "#5ac8fa"];
    const box = h("div", { class: "celebrate", role: "dialog", "aria-modal": "true", "aria-labelledby": "celebrateTitle" },
      Array.from({ length: 28 }, (_, i) => h("span", { class: "confetti", "aria-hidden": "true",
        style: `left:${(i * 37) % 100}%;background:${colors[i % colors.length]};animation-delay:${(i % 7) * 0.12}s` })),
      h("div", { class: "big", "aria-hidden": "true" }, p.missionDone ? "🏆" : "👏"),
      h("h2", { id: "celebrateTitle" }, p.missionDone ? t("missionComplete") : tx(mission.title)),
      h("div", { class: "xp" }, `+${p.gained} XP`), h("p", { class: "muted" }, t("xpEarned")),
      p.badges.map((id) => badgeById[id] && h("p", null, h("strong", null, `${badgeById[id].icon || "🏅"} ${t("newBadge")}: ${tx(badgeById[id].title)}`))),
      p.levels.map((id) => levelById[id] && h("p", null, h("strong", null, `🔓 ${t("levelUnlocked")}: ${tx(levelById[id].title)}`))),
      h("p", { style: "margin-top:16px;font-weight:600" }, t("rateMission")), h("div", { style: "display:flex;justify-content:center" }, stars),
      comment,
      h("div", { class: "btn-row", style: "justify-content:center" },
        h("button", { class: "btn", type: "button", onclick: () => close(true) }, t("sendRating")),
        h("button", { class: "btn btn-secondary", type: "button", onclick: () => close(false) }, t("skip"))));
    overlay.replaceChildren(box);
    overlay.hidden = false;
    box.querySelector(".star").focus();
  }

  // ------------------------------------------------------------------ assistant
  // Answers use a small, safe subset of Markdown: paragraphs, "- " lists, **bold** and [n] citations.
  function inlineText(text, citeTarget) {
    return text.split(/(\*\*[^*]+\*\*|\[\d+\])/).filter(Boolean).map((part) => {
      if (part.startsWith("**") && part.endsWith("**")) return h("strong", null, part.slice(2, -2));
      const cite = part.match(/^\[(\d+)\]$/);
      if (cite) return citeTarget(Number(cite[1]));
      return part;
    });
  }

  function richAnswer(text, citeTarget) {
    const root = h("div", { class: "answer" });
    let list = null;
    for (const raw of String(text).split("\n")) {
      const line = raw.trim();
      if (!line) { list = null; continue; }
      if (line.startsWith("- ")) {
        if (!list) { list = h("ul"); root.append(list); }
        list.append(h("li", null, inlineText(line.slice(2), citeTarget)));
      } else {
        list = null;
        root.append(h("p", null, inlineText(line, citeTarget)));
      }
    }
    return root;
  }

  let answerCounter = 0;
  function renderReply(reply) {
    const id = `a${++answerCounter}`;
    const known = new Set((reply.citations || []).map((c) => c.n));
    const citeTarget = (n) => known.has(n)
      ? h("a", { class: "cite", href: `#${id}-src-${n}`, "aria-label": `${t("sources")} ${n}`, onclick: (event) => {
          event.preventDefault();
          const target = document.getElementById(`${id}-src-${n}`);
          if (!target) return;
          target.scrollIntoView({ block: "nearest", behavior: "smooth" });
          target.classList.remove("flash"); void target.offsetWidth; target.classList.add("flash");
        } }, String(n))
      : null;
    const sources = (reply.citations || []).length ? h("div", { class: "answer-sources" },
      h("p", { class: "answer-sources-label" }, t("sources")),
      h("ol", null, reply.citations.map((c) => h("li", { id: `${id}-src-${c.n}` },
        h("span", { class: "source-n", "aria-hidden": "true" }, String(c.n)),
        h("div", { class: "source-body" },
          h("a", { class: "source-title", href: c.media_url, target: "_blank", rel: "noopener", title: t("openSource") }, c.title, " ↗"),
          h("span", { class: "source-meta" }, [c.file_format, c.language, c.uploaded ? t("uploadedFile") : null].filter(Boolean).join(" · ")),
          c.excerpt ? h("p", { class: "source-excerpt" }, `“${c.excerpt}”`) : null))))) : null;
    return h("div", null,
      richAnswer(reply.answer, citeTarget),
      sources,
      h("p", { class: `answer-mode answer-mode-${reply.mode}` }, reply.mode === "ai" ? "✦ " : "⌕ ", reply.mode === "ai" ? t("modeAi") : t("modeSearch")));
  }

  function miniChat(suggested, onAnswered) {
    const history = [];
    const log = h("div", { class: "chat", "aria-live": "polite" });
    const input = h("input", { class: "input", placeholder: t("questionPlaceholder"), "aria-label": t("questionPlaceholder"), maxlength: "500" });
    const button = h("button", { class: "btn", type: "submit" }, t("ask"));
    if (suggested) input.value = suggested;
    const ask = async (question) => {
      question = question.trim();
      if (!question || button.disabled) return;
      log.append(h("div", { class: "bubble me" }, question));
      const waiting = h("div", { class: "bubble bot bubble-wait", role: "status" }, h("span", { class: "typing", "aria-hidden": "true" }, h("i"), h("i"), h("i")), " ", t("searching"));
      log.append(waiting);
      button.disabled = true;
      try {
        const reply = await api("POST", "/api/assistant", { question, language: S.lang, history: history.slice(-8) });
        waiting.classList.remove("bubble-wait");
        waiting.removeAttribute("role");
        waiting.replaceChildren(renderReply(reply));
        history.push({ role: "user", text: question }, { role: "assistant", text: reply.answer });
        onAnswered && onAnswered(true);
      } catch (err) {
        waiting.classList.remove("bubble-wait");
        waiting.textContent = err.message;
      } finally {
        button.disabled = false;
      }
    };
    const form = h("form", { class: "chat-form", onsubmit: (event) => { event.preventDefault(); ask(input.value); input.value = ""; } },
      input, button);
    const reset = () => { history.length = 0; log.replaceChildren(); input.focus(); };
    const node = h("div", { class: "chat-wrap" }, log, form);
    node.resetChat = reset;
    return node;
  }

  function renderAssistant() {
    const suggestions = (S.journey.assistant_prompts || []).map(tx);
    for (const level of S.journey.levels) for (const m of level.missions || []) for (const st of m.steps || []) if (st.type === "assistant" && st.prompt) suggestions.push(tx(st.prompt));
    const chat = miniChat("", null);
    const input = chat.querySelector("input");
    show(h("section", { class: "card stack assistant-page" },
      h("div", { class: "assistant-top" },
        h("a", { href: "#/journey" }, "← ", t("backToMap")),
        h("button", { class: "btn btn-secondary btn-small", type: "button", onclick: () => chat.resetChat() }, t("newChat"))),
      h("h1", null, t("assistantTitle")),
      h("p", { class: "muted" }, t("assistantLead")),
      h("p", { class: "assistant-meta" },
        h("span", { class: `answer-mode answer-mode-${S.session.assistant_mode}` }, S.session.assistant_mode === "ai" ? "✦ " : "⌕ ",
          S.session.assistant_mode === "ai" ? t("modeAi") : t("modeSearch")),
        h("a", { href: "#/library" }, t("uploadFiles"), " →")),
      h("div", { class: "suggestions" }, suggestions.slice(0, 4).map((q) => h("button", { class: "topic-chip", type: "button",
        onclick: () => { input.value = q; input.form.requestSubmit(); } }, q))),
      chat));
  }

  // ------------------------------------------------------------------ admin
  const blankText = () => ({ cs: "", en: "" });
  const uid = (prefix) => `${prefix}-${Math.random().toString(36).slice(2, 8)}`;

  async function renderAdmin() {
    const A = S.admin;
    if (!A.draft || A.draft.id !== S.journeyId) {
      A.draft = structuredClone(S.journey);
      delete A.draft.documents; delete A.draft.ranks;
      A.dirty = false;
      A.stats = null;
    }
    if (!A.documents) A.documents = await api("GET", "/api/documents").catch(() => []);
    if (!A.stats) A.stats = await api("GET", `/api/admin/journeys/${encodeURIComponent(S.journeyId)}/stats`).catch(() => null);
    const status = h("p", { class: "error-text", role: "status" });
    const markDirty = () => { A.dirty = true; status.textContent = t("unsaved"); };

    const textPair = (obj, key, labelCs, labelEn, multiline) => {
      obj[key] = obj[key] && typeof obj[key] === "object" ? obj[key] : blankText();
      const make = (lang, label) => {
        const el = multiline ? h("textarea", { class: "input" }) : h("input", { class: "input" });
        el.value = obj[key][lang] || "";
        el.addEventListener("input", () => { obj[key][lang] = el.value; markDirty(); });
        return [h("label", { class: "field" }, label, el)];
      };
      return h("div", { class: "admin-fields" }, make("cs", labelCs), make("en", labelEn));
    };
    const moveButtons = (list, index, rerender) => h("span", { class: "row-actions" },
      h("button", { class: "btn btn-secondary btn-small", type: "button", title: t("moveUp"), "aria-label": t("moveUp"), disabled: index === 0,
        onclick: (e) => { e.preventDefault(); [list[index - 1], list[index]] = [list[index], list[index - 1]]; markDirty(); rerender(); } }, "↑"),
      h("button", { class: "btn btn-secondary btn-small", type: "button", title: t("moveDown"), "aria-label": t("moveDown"), disabled: index === list.length - 1,
        onclick: (e) => { e.preventDefault(); [list[index + 1], list[index]] = [list[index], list[index + 1]]; markDirty(); rerender(); } }, "↓"),
      h("button", { class: "btn btn-danger btn-small", type: "button", title: t("remove"), "aria-label": t("remove"),
        onclick: (e) => { e.preventDefault(); if (confirm(t("removeConfirm"))) { list.splice(index, 1); markDirty(); rerender(); } } }, "✕"));

    const select = (value, options, onChange) => {
      const el = h("select", { class: "input" }, options.map(([v, label]) => h("option", { value: v, selected: v === value }, label)));
      el.addEventListener("change", () => { onChange(el.value); markDirty(); });
      return el;
    };

    const stepEditor = (mission, step, si, rerender) => {
      const extra = Object.fromEntries(Object.entries(step).filter(([k]) => !MAIN_STEP_FIELDS.includes(k)));
      const json = h("textarea", { class: "input", style: "font-family:monospace;font-size:.82rem;min-height:140px", "data-json-for": `${mission.id}/${step.id}` });
      json.value = JSON.stringify(extra, null, 2);
      json.addEventListener("input", markDirty);
      json._apply = () => {
        const parsed = JSON.parse(json.value || "{}");
        for (const key of Object.keys(step)) if (!MAIN_STEP_FIELDS.includes(key)) delete step[key];
        Object.assign(step, parsed);
      };
      const sourceSelect = h("select", { class: "input", multiple: true, size: "6" },
        A.documents.map((d) => h("option", { value: d.file_name, selected: (step.sources || []).includes(d.file_name) }, `${d.file_format} · ${d.file_name}`)));
      sourceSelect.addEventListener("change", () => { step.sources = [...sourceSelect.selectedOptions].map((o) => o.value); markDirty(); });
      const xp = h("input", { class: "input", type: "number", min: "0", max: "200", value: String(step.xp || 10) });
      xp.addEventListener("input", () => { step.xp = Number(xp.value) || 0; markDirty(); });
      return h("details", null,
        h("summary", null, h("span", null, STEP_ICONS[step.type] || "•"), h("span", { class: "grow" }, tx(step.title) || step.id),
          h("span", { class: "tag tag-grey" }, step.type), moveButtons(mission.steps, si, rerender)),
        h("div", { class: "inner" },
          h("div", { class: "admin-fields" },
            h("label", { class: "field" }, t("type"), select(step.type, Object.keys(STEP_ICONS).map((k) => [k, k]), (v) => { step.type = v; })),
            h("label", { class: "field" }, "XP", xp)),
          textPair(step, "title", t("titleCs"), t("titleEn")),
          BODY_TYPES.has(step.type) ? textPair(step, "body", t("bodyCs"), t("bodyEn"), true) : null,
          h("label", { class: "field" }, t("sourcesLabel"), sourceSelect),
          h("label", { class: "field" }, t("advanced"), json)));
    };

    const missionEditor = (level, mission, mi, rerender) => h("details", null,
      h("summary", null, h("span", { class: "grow" }, tx(mission.title) || mission.id),
        mission.required === false ? h("span", { class: "tag tag-grey" }, t("optional")) : null,
        h("span", { class: "tag" }, `${(mission.steps || []).length} ${t("steps")}`), moveButtons(level.missions, mi, rerender)),
      h("div", { class: "inner" },
        textPair(mission, "title", t("titleCs"), t("titleEn")),
        textPair(mission, "summary", t("summaryCs"), t("summaryEn"), true),
        h("div", { class: "admin-fields" },
          h("label", { class: "field" }, t("category"), select(mission.category, S.categories.map((c) => [c.id, tx(c.name)]), (v) => { mission.category = v; })),
          h("label", { class: "field" }, t("audience"), select(mission.audience || "all",
            [["all", t("audienceAll")], ["first_time", t("firstTime")], ["experienced", t("experienced")]], (v) => { mission.audience = v; })),
          h("label", { class: "field" }, t("minutesLabel"), (() => {
            const el = h("input", { class: "input", type: "number", min: "1", value: String(mission.estimated_minutes || 5) });
            el.addEventListener("input", () => { mission.estimated_minutes = Number(el.value) || 5; markDirty(); });
            return el;
          })()),
          h("label", { class: "field", style: "display:flex;gap:8px;align-items:center" }, (() => {
            const el = h("input", { type: "checkbox", checked: mission.required !== false });
            el.addEventListener("change", () => { mission.required = el.checked; markDirty(); });
            return el;
          })(), t("required"))),
        (mission.steps || []).map((step, si) => stepEditor(mission, step, si, rerender)),
        h("button", { class: "btn btn-secondary btn-small", type: "button", style: "margin-top:10px", onclick: () => {
          mission.steps = mission.steps || [];
          mission.steps.push({ id: uid("s"), type: "article", xp: 10, title: { cs: "Nový krok", en: "New step" }, body: blankText() });
          markDirty(); rerender();
        } }, "+ ", t("addStep"))));

    const tree = h("div", { class: "admin-tree" });
    const drawTree = () => {
      const openState = [...tree.querySelectorAll("details")].map((d) => d.open);
      tree.replaceChildren(...A.draft.levels.map((level, li) => h("details", { open: true },
        h("summary", null, h("span", { "aria-hidden": "true" }, level.icon || "⭐"), h("span", { class: "grow" }, `${t("level")} ${li + 1}: ${tx(level.title)}`),
          moveButtons(A.draft.levels, li, drawTree)),
        h("div", { class: "inner" },
          textPair(level, "title", t("titleCs"), t("titleEn")),
          textPair(level, "description", t("summaryCs"), t("summaryEn")),
          (level.missions || []).map((mission, mi) => missionEditor(level, mission, mi, drawTree)),
          h("button", { class: "btn btn-secondary btn-small", type: "button", style: "margin-top:10px", onclick: () => {
            level.missions = level.missions || [];
            level.missions.push({ id: uid("m"), title: { cs: "Nová mise", en: "New mission" }, summary: blankText(),
              category: (S.categories[0] || {}).id, audience: "all", required: true, estimated_minutes: 5,
              steps: [{ id: "s1", type: "article", xp: 10, title: { cs: "Nový krok", en: "New step" }, body: blankText() }] });
            markDirty(); drawTree();
          } }, "+ ", t("addMission"))))));
      tree.querySelectorAll("details").forEach((d, i) => { if (openState[i] !== undefined) d.open = openState[i]; });
    };
    drawTree();

    const save = async () => {
      try {
        for (const area of tree.querySelectorAll("textarea[data-json-for]")) {
          try { area._apply(); } catch { status.textContent = `${t("invalidJson")} ${area.dataset.jsonFor}`; area.focus(); return; }
        }
        const saved = await api("PUT", `/api/admin/journeys/${encodeURIComponent(S.journeyId)}`, A.draft);
        A.dirty = false; A.draft = null;
        await loadJourney();
        toast(t("saved"));
        renderAdmin();
        return saved;
      } catch (err) { status.textContent = err.message; }
    };

    const newId = h("input", { class: "input", placeholder: "team-lead-2" });
    const newCs = h("input", { class: "input" });
    const newEn = h("input", { class: "input" });
    const copyFrom = h("select", { class: "input" }, h("option", { value: "" }, t("blank")), S.journeys.map((j) => h("option", { value: j.id }, tx(j.title))));
    const createStatus = h("p", { class: "error-text", role: "status" });

    const statsBlock = A.stats ? h("section", { class: "card stack" }, h("h2", null, "📊 ", t("stats")),
      h("div", { class: "table-wrap" }, h("table", null,
        h("thead", null, h("tr", null, [t("user"), t("xp"), t("missions"), t("badges"), t("streak"), t("lastActivity")].map((c) => h("th", null, c)))),
        h("tbody", null, A.stats.users.map((u) => h("tr", null, h("td", null, u.user), h("td", null, u.xp), h("td", null, `${u.missions_done}/${u.missions_total}`),
          h("td", null, u.badges), h("td", null, u.streak), h("td", null, u.last_completed_at ? new Date(u.last_completed_at).toLocaleString() : "–")))))),
      h("div", { class: "table-wrap" }, h("table", null,
        h("thead", null, h("tr", null, [t("missions"), t("completedBy"), t("rating")].map((c) => h("th", null, c)))),
        h("tbody", null, A.stats.missions.map((m) => h("tr", null, h("td", null, tx(m.title)), h("td", null, m.completed_by),
          h("td", null, m.rating ? `★ ${m.rating} (${m.ratings})` : "–"))))))) : null;

    show(h("div", { class: "stack" },
      h("section", { class: "card" }, h("a", { href: "#/journey" }, "← ", t("backToMap")),
        h("h1", { style: "margin-top:8px" }, "🛠️ ", t("adminTitle")), h("p", { class: "muted" }, t("adminLead")),
        S.journeys.length > 1 ? h("label", { class: "field" }, t("journey"), select(S.journeyId, S.journeys.map((j) => [j.id, tx(j.title)]), async (v) => {
          if (A.dirty && !confirm(t("unsaved"))) return;
          S.journeyId = v; storageSet("lh-journey", v); A.draft = null; await loadJourney(); renderAdmin();
        })) : null,
        textPair(A.draft, "title", t("titleCs"), t("titleEn")),
        textPair(A.draft, "description", t("summaryCs"), t("summaryEn"), true)),
      tree,
      h("button", { class: "btn btn-secondary", type: "button", onclick: () => {
        A.draft.levels.push({ id: uid("level"), icon: "⭐", title: { cs: "Nová úroveň", en: "New level" }, description: blankText(), missions: [] });
        markDirty(); drawTree();
      } }, "+ ", t("addLevel")),
      h("div", { class: "sticky-save" }, status,
        h("button", { class: "btn btn-secondary", type: "button", onclick: () => { A.draft = null; A.dirty = false; renderAdmin(); } }, t("discard")),
        S.journey._customised ? h("button", { class: "btn btn-danger", type: "button", onclick: async () => {
          if (!confirm(t("resetSeedConfirm"))) return;
          try { await api("DELETE", `/api/admin/journeys/${encodeURIComponent(S.journeyId)}/customisation`); A.draft = null; A.dirty = false; await loadJourney(); renderAdmin(); }
          catch (err) { status.textContent = err.message; }
        } }, t("resetSeed")) : null,
        h("button", { class: "btn", type: "button", onclick: save }, "💾 ", t("save"))),
      statsBlock,
      h("section", { class: "card" }, h("h2", null, "➕ ", t("newJourney")),
        h("div", { class: "admin-fields" },
          h("label", { class: "field" }, t("journeyId"), newId),
          h("label", { class: "field" }, t("copyFrom"), copyFrom),
          h("label", { class: "field" }, t("titleCs"), newCs),
          h("label", { class: "field" }, t("titleEn"), newEn)),
        createStatus,
        h("button", { class: "btn btn-dark", type: "button", onclick: async () => {
          try {
            const created = await api("POST", "/api/admin/journeys", { id: newId.value, title: { cs: newCs.value, en: newEn.value }, copy_from: copyFrom.value });
            S.journeyId = created.id; storageSet("lh-journey", created.id); A.draft = null; await loadJourney(); renderAdmin(); toast(t("saved"));
          } catch (err) { createStatus.textContent = err.message; }
        } }, t("create")))));
  }

  // Small API for other scripts (web/js/play.js adds "My people" and the week game).
  window.LeaderHub = {
    S, h, t, tx, api, toast, show, render, updateHud, richText, VIEWS,
    addText(dict) { for (const [lang, values] of Object.entries(dict)) Object.assign(UI[lang], values); },
    async refreshSummary() {
      if (!S.journeyId) return;
      S.summary = await api("GET", `/api/journeys/${encodeURIComponent(S.journeyId)}/progress`);
      updateHud();
    }
  };

  document.addEventListener("DOMContentLoaded", boot);
})();
