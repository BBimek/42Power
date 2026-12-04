// Open challenges (#/challenges, #/challenge/<id>): short workplace problems solved with the real library and My people.
// The player pins documents and people to a case file (📌 buttons in the library and My people), picks a few moves,
// may write the plan in their own words, and gets a verdict with feedback and links. Progress builds a car in the garage.
// Content: config/challenges. Server: src/leaderhub/challenges.py. Styles: web/css/challenges.css.
(() => {
  "use strict";
  const L = window.LeaderHub;
  if (!L) return;
  const { S, h, t, tx, api, toast, show, VIEWS } = L;

  L.addText({
    en: {
      chTitle: "Open challenges", chLead: "Real problems from a leader's week. There is no single right path: explore the library and your people, collect what helps and decide what you would do.",
      chTile: "Open challenges", chTileLead: "3–5 minute problems from a leader's week. Find the answer in the library and your people, then make your plan.",
      chStart: "Start", chContinue: "Continue", chAgain: "Try again", chLocked: "Try the previous challenge first.", chMin: "min",
      chGarage: "Your garage", chGarageLead: "Each challenge you solve adds a part to your car.", chPartLocked: "Locked",
      chStars: "stars", chJudged: "You will be judged on", chMust: "Must", chMoves: "Your moves", chMovesHint: "Pick up to {n}. Some moves look tempting but break the rules.",
      chPlan: "Your plan in your own words", chPlanAi: "Optional. Claude reads it and can credit good ideas that are not in the moves.",
      chPlanRules: "Optional. After you submit, compare it with the model answer.", chPlanPh: "e.g. First I would…",
      chSubmit: "Submit my plan", chSubmitting: "Judging your plan…", chCase: "Case file", chCaseEmpty: "Nothing pinned yet. Open the library or My people and press 📌 Pin on anything that helps.",
      chFind: "Explore", chLib: "Knowledge library", chAsk: "Ask the library", chPeople: "My people", chDirectoryHint: "In My people, “Add people” opens the whole company directory.",
      chPin: "Pin", chPinned: "Pinned", chUnpin: "Remove from the case file", chPinTo: "Pin to the case file", chFull: "The case file is full. Remove something first.",
      chBack: "Back to the challenge", chAll: "All challenges", chActive: "Case file", chSwitch: "You have an unfinished challenge. Start this one instead?",
      chAccepted: "Plan accepted", chRejected: "Plan not accepted: a must was missed", chMet: "met", chOf: "of", chIn: "in",
      chBrokenBy: "Broken by your move", chByPlan: "Credited for your own words", chGood: "What good looks like", chUsed: "You used",
      chWhere: "Where to find it", chYourMoves: "Your moves", chYourCase: "Your case file", chUseful: "helped", chNotNeeded: "not needed here",
      chModel: "Show a model answer", chYourPlan: "Your plan", chNext: "Next challenge", chNewPart: "New for your car", chAiNote: "Judged by Claude and the rules",
      chRulesNote: "Judged by the rules: your moves and your case file", chEmptyPlan: "Pin something, pick a move or write your plan first.",
      chModeAi: "Claude reads your own words too.", chModeRules: "Judged by your moves and case file. With an AI key, Claude also reads your own words.",
      chDone: "Done", chNotTried: "Not tried yet", chDoc: "Document", chPerson: "Person",
    },
    cs: {
      chTitle: "Otevřené výzvy", chLead: "Skutečné problémy z týdne lídra. Neexistuje jediná správná cesta: prozkoumejte knihovnu a své lidi, posbírejte, co pomůže, a rozhodněte, co uděláte.",
      chTile: "Otevřené výzvy", chTileLead: "Problémy z týdne lídra na 3–5 minut. Odpověď najdete v knihovně a u svých lidí, pak sestavíte plán.",
      chStart: "Začít", chContinue: "Pokračovat", chAgain: "Zkusit znovu", chLocked: "Nejdřív zkuste předchozí výzvu.", chMin: "min",
      chGarage: "Vaše garáž", chGarageLead: "Každá vyřešená výzva přidá vašemu autu nový díl.", chPartLocked: "Zamčeno",
      chStars: "hvězd", chJudged: "Hodnotí se", chMust: "Povinné", chMoves: "Vaše kroky", chMovesHint: "Vyberte nejvýš {n}. Některé kroky lákají, ale porušují pravidla.",
      chPlan: "Váš plán vlastními slovy", chPlanAi: "Nepovinné. Claude ho přečte a může ocenit dobré nápady, které v krocích nejsou.",
      chPlanRules: "Nepovinné. Po odeslání ho porovnejte se vzorovou odpovědí.", chPlanPh: "např. Nejdřív bych…",
      chSubmit: "Odeslat plán", chSubmitting: "Hodnotím váš plán…", chCase: "Spis", chCaseEmpty: "Zatím nic připnuto. Otevřete knihovnu nebo Moje lidi a u všeho užitečného dejte 📌 Připnout.",
      chFind: "Prozkoumat", chLib: "Knihovna znalostí", chAsk: "Zeptat se knihovny", chPeople: "Moji lidé", chDirectoryHint: "V Mých lidech otevře „Přidat lidi“ adresář celé firmy.",
      chPin: "Připnout", chPinned: "Připnuto", chUnpin: "Odebrat ze spisu", chPinTo: "Připnout do spisu", chFull: "Spis je plný. Nejdřív něco odeberte.",
      chBack: "Zpět k výzvě", chAll: "Všechny výzvy", chActive: "Spis", chSwitch: "Máte rozdělanou výzvu. Začít místo ní tuhle?",
      chAccepted: "Plán přijat", chRejected: "Plán nepřijat: chybí povinná věc", chMet: "splněno", chOf: "z", chIn: "za",
      chBrokenBy: "Porušeno vaším krokem", chByPlan: "Uznáno za vaše vlastní slova", chGood: "Jak to vypadá dobře", chUsed: "Použili jste",
      chWhere: "Kde to najdete", chYourMoves: "Vaše kroky", chYourCase: "Váš spis", chUseful: "pomohlo", chNotNeeded: "tady nebylo potřeba",
      chModel: "Ukázat vzorovou odpověď", chYourPlan: "Váš plán", chNext: "Další výzva", chNewPart: "Nový díl pro vaše auto", chAiNote: "Hodnotil Claude a pravidla",
      chRulesNote: "Hodnoceno podle pravidel: vaše kroky a váš spis", chEmptyPlan: "Nejdřív něco připněte, vyberte krok nebo napište plán.",
      chModeAi: "Claude čte i vaše vlastní slova.", chModeRules: "Hodnotí se vaše kroky a spis. S AI klíčem čte Claude i vaše vlastní slova.",
      chDone: "Hotovo", chNotTried: "Zatím nezkoušeno", chDoc: "Dokument", chPerson: "Člověk",
    },
  });

  L.addText({
    en: {
      chStep1: "The situation", chStep2: "Investigate", chStep3: "Decide",
      chStep2Lead: "Find the people and documents that help. Open them and press 📌 Pin – they go into your case file below. Pinning the right ones counts.",
      chStep3Lead: "Pick up to {n} moves. Some look tempting but break the rules.",
      chHints: "Where to look", chSearchFor: "Search the library for", chOwnWords: "Add your plan in your own words (optional)",
      chWhy: "Why this one", chSource: "Source", chGoodPlan: "A good plan covers", chHowTitle: "How it works",
      chHow1: "Read what your colleagues tell you.", chHow2: "Look things up in the library and My people, and pin what helps.",
      chHow3: "Pick your moves and get feedback with links to read more.",
    },
    cs: {
      chStep1: "Situace", chStep2: "Prozkoumejte", chStep3: "Rozhodněte",
      chStep2Lead: "Najděte lidi a dokumenty, které pomohou. Otevřete je a dejte 📌 Připnout – uloží se do spisu níže. Připnout ty správné se počítá.",
      chStep3Lead: "Vyberte nejvýš {n} kroky. Některé lákají, ale porušují pravidla.",
      chHints: "Kde hledat", chSearchFor: "Hledat v knihovně", chOwnWords: "Doplnit plán vlastními slovy (nepovinné)",
      chWhy: "Proč právě tohle", chSource: "Zdroj", chGoodPlan: "Dobrý plán pokrývá", chHowTitle: "Jak to funguje",
      chHow1: "Přečtěte si, co vám kolegové píšou.", chHow2: "Hledejte v knihovně a v Mých lidech a připněte, co pomůže.",
      chHow3: "Vyberte kroky a dostanete zpětnou vazbu s odkazy, kde si přečíst víc.",
    },
  });

  // A hint can open the library with a search typed in (web/js/library.js asks for it once).
  let libraryQuery = "";
  L.takeLibraryQuery = () => { const q = libraryQuery; libraryQuery = ""; return q; };
  const openLibrarySearch = (q) => { libraryQuery = q; location.hash = "#/library"; };
  L.openLibrarySearch = openLibrarySearch;

  const whyLine = (why) => why ? h("p", { class: "why-line" }, h("span", { class: "why-label" }, "📊 ", t("chWhy"), ": "), tx(why.text), " ",
    h("a", { href: why.link, target: "_blank", rel: "noopener noreferrer" }, t("chSource"), " ↗")) : null;
  const stepHead = (n, title, lead) => h("div", { class: "step-head" }, h("span", { class: "step-number", "aria-hidden": "true" }, String(n)),
    h("div", null, h("h2", null, h("span", { class: "sr-only" }, `${n}. `), title), lead ? h("p", { class: "muted" }, lead) : null));

  // ------------------------------------------------------------------ the case file (kept in this browser until you submit)
  const storageKey = () => `lh-case-${(S.session && S.session.user) || "guest"}`;
  function getCase() {
    try { return JSON.parse(localStorage.getItem(storageKey())) || null; } catch { return null; }
  }
  function setCase(value) {
    try {
      if (value) localStorage.setItem(storageKey(), JSON.stringify(value)); else localStorage.removeItem(storageKey());
    } catch { /* private mode: the case lives only on this page */ }
    document.dispatchEvent(new Event("leaderhub:case"));
  }
  function newCase(c) {
    return { id: c.id, icon: c.icon, title: c.title, limits: c.limits, pins: [], actions: [], plan: "", started: Date.now() };
  }
  const isPinned = (kind, id) => { const c = getCase(); return !!(c && c.pins.some((p) => p.kind === kind && p.id === id)); };

  function togglePin(kind, id, label) {
    const c = getCase();
    if (!c) return false;
    const at = c.pins.findIndex((p) => p.kind === kind && p.id === id);
    if (at >= 0) c.pins.splice(at, 1);
    else if (c.pins.length >= c.limits.pins) { toast(t("chFull")); return isPinned(kind, id); }
    else c.pins.push({ kind, id, label: String(label || id).slice(0, 140) });
    setCase(c);
    return at < 0;
  }

  // Collecting evidence: you went from the open challenge to the library or My people.
  // Coming from anywhere else (for example Leader on Duty) shows no case file.
  const COLLECT = /^#\/(library|people)(\/|$)/;
  function collecting() {
    const hash = location.hash;
    try {
      if (hash.startsWith("#/challenge/")) sessionStorage.setItem("lh-case-trail", "1");
      else if (!COLLECT.test(hash)) sessionStorage.removeItem("lh-case-trail");
      return COLLECT.test(hash) && !hash.startsWith("#/library/ask") && sessionStorage.getItem("lh-case-trail") === "1";
    } catch { return false; }
  }

  // A "📌 Pin" button for the library and My people. Null unless you came here from an open challenge.
  L.casePinButton = (kind, id, label) => {
    if (!getCase() || !collecting()) return null;
    const button = h("button", { class: "pin-btn", type: "button" });
    const paint = () => {
      const on = isPinned(kind, id);
      button.classList.toggle("pinned", on);
      button.setAttribute("aria-pressed", String(on));
      button.setAttribute("aria-label", `${on ? t("chUnpin") : t("chPinTo")}: ${label}`);
      button.textContent = on ? `📌 ${t("chPinned")}` : `📌 ${t("chPin")}`;
    };
    button.addEventListener("click", () => { togglePin(kind, id, label); paint(); });
    paint();
    return button;
  };

  // The dock: while a challenge is open, every page shows the case file and a way back.
  let dock = null;
  function updateDock() {
    const c = S.session ? getCase() : null;
    if (!dock) {
      dock = h("div", { class: "case-dock", role: "region", "aria-label": t("chActive") });
      document.body.append(dock);
    }
    // Only while you collect evidence for the case, never over the games.
    const visible = !!c && collecting();
    dock.hidden = !visible;
    document.body.classList.toggle("has-case-dock", visible);
    if (!visible) return;
    dock.setAttribute("aria-label", t("chActive"));
    dock.replaceChildren(
      h("span", { class: "case-dock-icon", "aria-hidden": "true" }, c.icon || "🎯"),
      h("span", { class: "case-dock-text" }, h("strong", null, tx(c.title)), h("span", null, `🗂 ${t("chActive")}: ${c.pins.length}/${c.limits.pins}`)),
      h("a", { class: "btn btn-small", href: `#/challenge/${encodeURIComponent(c.id)}` }, "← ", t("chBack")));
  }
  document.addEventListener("leaderhub:case", updateDock);
  document.addEventListener("leaderhub:render", updateDock);
  window.addEventListener("hashchange", updateDock);
  window.addEventListener("storage", updateDock);

  // ------------------------------------------------------------------ the car in the garage
  function car(parts, fresh = "") {
    const has = (p) => parts.includes(p);
    const paint = has("paint") ? "#0E3A2F" : "#AEB9B3";
    const ns = "http://www.w3.org/2000/svg";
    const el = (tag, attrs, ...kids) => {
      const node = document.createElementNS(ns, tag);
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
      kids.forEach((k) => node.append(k));
      return node;
    };
    const wheel = (cx) => {
      const g = el("g", { class: fresh === "rims" ? "part-new" : "" });
      g.append(el("circle", { cx, cy: 92, r: 21, fill: "#14201b" }));
      if (has("rims")) {
        g.append(el("circle", { cx, cy: 92, r: 14, fill: "#DCE5E0" }));
        for (let i = 0; i < 5; i += 1) {
          const a = (i * 72 * Math.PI) / 180;
          g.append(el("line", { x1: cx, y1: 92, x2: cx + 13 * Math.cos(a), y2: 92 + 13 * Math.sin(a), stroke: "#0E3A2F", "stroke-width": 4, "stroke-linecap": "round" }));
        }
        g.append(el("circle", { cx, cy: 92, r: 4, fill: "#78FAAE" }));
      } else {
        g.append(el("circle", { cx, cy: 92, r: 9, fill: "#4a5953" }));
      }
      return g;
    };
    const svg = el("svg", { viewBox: "0 0 300 124", class: "garage-car", role: "img", "aria-label": t("chGarage") });
    svg.append(
      el("ellipse", { cx: 152, cy: 114, rx: 132, ry: 6, fill: "rgba(11,34,28,0.12)" }),
      el("path", { class: fresh === "paint" ? "part-new" : "", fill: paint, d: "M18,92 L22,66 Q26,54 44,51 L96,47 L124,26 Q132,20 146,20 L204,20 Q218,20 228,30 L250,50 L272,56 Q286,60 287,74 L287,92 Z" }),
      el("path", { fill: "#cfe9f3", opacity: "0.9", d: "M104,47 L129,28 L168,28 L168,47 Z" }),
      el("path", { fill: "#cfe9f3", opacity: "0.9", d: "M175,28 L204,28 Q213,28 221,35 L234,47 L175,47 Z" }),
      el("rect", { x: 275, y: 62, width: 10, height: 6, rx: 2, fill: "#F6F3C4" }),
      el("rect", { x: 18, y: 64, width: 7, height: 6, rx: 2, fill: "#E8594F" }),
      wheel(76), wheel(232));
    if (has("paint")) svg.append(el("path", { class: fresh === "paint" ? "part-new" : "", d: "M24,74 L285,74", stroke: "#78FAAE", "stroke-width": 3 }));
    if (has("tint")) {
      svg.append(el("path", { class: fresh === "tint" ? "part-new" : "", fill: "#1d2f29", opacity: "0.75", d: "M104,47 L129,28 L168,28 L168,47 Z M175,28 L204,28 Q213,28 221,35 L234,47 L175,47 Z" }));
    }
    if (has("lights")) {
      svg.append(el("g", { class: fresh === "lights" ? "part-new" : "" },
        el("path", { d: "M285,62 L300,56 L300,74 L285,68 Z", fill: "rgba(246,243,196,0.7)" }),
        el("rect", { x: 272, y: 61, width: 14, height: 8, rx: 2, fill: "#FFFFFF", stroke: "#78FAAE", "stroke-width": 1.5 })));
    }
    if (has("spoiler")) {
      svg.append(el("g", { class: fresh === "spoiler" ? "part-new" : "" },
        el("rect", { x: 30, y: 45, width: 30, height: 5, rx: 2, fill: "#0b221c" }),
        el("rect", { x: 40, y: 49, width: 4, height: 5, fill: "#0b221c" })));
    }
    if (has("plate")) {
      svg.append(el("g", { class: fresh === "plate" ? "part-new" : "" },
        el("rect", { x: 30, y: 78, width: 30, height: 10, rx: 2, fill: "#FFFFFF", stroke: "#0b221c", "stroke-width": 1 }),
        el("text", { x: 45, y: 86, "text-anchor": "middle", "font-size": 7, "font-weight": 700, fill: "#0b221c", "font-family": "Arial, sans-serif" }, "LEADER")));
    }
    const part = (id, ...kids) => { if (has(id)) svg.append(el("g", { class: fresh === id ? "part-new" : "" }, ...kids)); };
    part("stripes", el("path", { d: "M30,60 L282,60 M30,65 L282,65", stroke: "#F6F3C4", "stroke-width": 2 }));
    part("sunroof", el("rect", { x: 150, y: 19, width: 42, height: 4, rx: 2, fill: "#1d2f29" }));
    part("mirror", el("path", { d: "M234,41 L245,39 L246,46 L236,47 Z", fill: "#DCE5E0", stroke: "#0b221c", "stroke-width": 1 }));
    part("foglights", el("circle", { cx: 279, cy: 84, r: 3.5, fill: "#F6F3C4", stroke: "#0b221c", "stroke-width": 1 }));
    part("badge", el("circle", { cx: 150, cy: 82, r: 6, fill: "#78FAAE", stroke: "#0b221c", "stroke-width": 1 }),
      el("text", { x: 150, y: 85, "text-anchor": "middle", "font-size": 8, fill: "#0b221c", "font-family": "Arial, sans-serif" }, "★"));
    part("exhaust", el("rect", { x: 9, y: 86, width: 13, height: 5, rx: 2, fill: "#6b7570", stroke: "#0b221c", "stroke-width": 1 }));
    part("mudflaps", el("rect", { x: 99, y: 88, width: 4, height: 13, rx: 1, fill: "#0b221c" }),
      el("rect", { x: 255, y: 88, width: 4, height: 13, rx: 1, fill: "#0b221c" }));
    part("antenna", el("path", { d: "M122,25 L130,14 L136,22 Z", fill: "#0b221c" }));
    if (has("roofbox")) {
      svg.append(el("g", { class: fresh === "roofbox" ? "part-new" : "" },
        el("rect", { x: 140, y: 6, width: 74, height: 12, rx: 6, fill: "#0b221c" }),
        el("rect", { x: 146, y: 17, width: 4, height: 4, fill: "#0b221c" }),
        el("rect", { x: 204, y: 17, width: 4, height: 4, fill: "#0b221c" })));
    }
    return svg;
  }

  function garage(list) {
    return h("section", { class: "garage card" },
      h("div", { class: "garage-stage" }, car(list.parts)),
      h("div", { class: "garage-info" },
        h("h2", null, "🔧 ", t("chGarage")), h("p", { class: "muted" }, t("chGarageLead")),
        h("p", { class: "garage-stars" }, `★ ${list.stars}/${list.max_stars} ${t("chStars")}`),
        h("ul", { class: "garage-parts" }, list.challenges.map((c) => {
          const got = list.parts.includes(c.reward.id);
          return h("li", { class: got ? "got" : "" }, got ? "✓ " : "🔒 ", tx(c.reward.title));
        }))));
  }

  // ------------------------------------------------------------------ list
  const stars = (n) => h("span", { class: "ch-stars", "aria-label": `${n}/3 ${t("chStars")}` }, "★".repeat(n), h("span", { class: "star-off" }, "☆".repeat(3 - n)));
  const loading = () => show(h("div", { class: "state-panel" }, h("div", { class: "spinner", "aria-hidden": "true" })));
  const failed = (err) => show(h("div", { class: "state-panel", role: "alert" }, h("strong", null, err.message),
    h("a", { class: "btn", href: "#/challenges" }, t("chAll"))));

  L.challengeSummary = () => api("GET", "/api/challenges");

  VIEWS.challenges = async () => {
    loading();
    let list;
    try { list = await api("GET", "/api/challenges"); } catch (err) { return failed(err); }
    const open = getCase();
    show(h("div", { class: "challenges-page" },
      h("header", { class: "people-head" }, h("div", null, h("h1", null, "🎯 ", t("chTitle")), h("p", { class: "muted" }, t("chLead")),
        h("p", { class: "muted small-print" }, list.mode === "ai" ? t("chModeAi") : t("chModeRules")))),
      h("ol", { class: "how-strip", "aria-label": t("chHowTitle") },
        [t("chHow1"), t("chHow2"), t("chHow3")].map((text, i) => h("li", null, h("span", { class: "step-number", "aria-hidden": "true" }, String(i + 1)), text))),
      garage(list),
      h("ol", { class: "challenge-list" }, list.challenges.map((c, i) => {
        const current = open && open.id === c.id;
        const label = current ? t("chContinue") : c.attempts ? t("chAgain") : t("chStart");
        return h("li", { class: `challenge-card card ${c.unlocked ? "" : "locked"}` },
          h("span", { class: "challenge-icon", "aria-hidden": "true" }, c.unlocked ? c.icon : "🔒"),
          h("div", { class: "challenge-body" },
            h("span", { class: "eyebrow-small" }, `${i + 1} · ${c.minutes} ${t("chMin")}`),
            h("h2", null, tx(c.title)), h("p", { class: "muted" }, c.unlocked ? tx(c.teaser) : t("chLocked")),
            c.why ? h("p", { class: "why-mini" }, "📊 ", tx(c.why.text)) : null,
            h("p", { class: "challenge-meta" }, c.attempts ? stars(c.stars) : h("span", { class: "muted" }, t("chNotTried")),
              h("span", { class: "muted" }, ` · 🔧 ${tx(c.reward.title)}`))),
          c.unlocked ? h("a", { class: `btn btn-small ${c.attempts && !current ? "btn-secondary" : ""}`, href: `#/challenge/${encodeURIComponent(c.id)}` },
            "▶ ", label) : null);
      }))));
  };

  // ------------------------------------------------------------------ one challenge
  let lastVerdict = null; // {id, data}: shown again on a language switch

  VIEWS.challenge = async (id) => {
    if (lastVerdict && lastVerdict.id === id && !(getCase() && getCase().id === id)) return renderVerdict(lastVerdict.data);
    loading();
    let c;
    try { c = await api("GET", `/api/challenges/${encodeURIComponent(id)}`); } catch (err) { return failed(err); }
    let current = getCase();
    if (current && current.id !== c.id) {
      if (current.pins.length || current.actions.length || current.plan) {
        if (!window.confirm(t("chSwitch"))) { location.hash = `#/challenge/${encodeURIComponent(current.id)}`; return; }
      }
      current = null;
    }
    if (!current) { current = newCase(c); setCase(current); }
    lastVerdict = null;
    renderChallenge(c);
  };

  // One column, three numbered steps: the situation, investigate (hints + case file), decide (moves).
  function renderChallenge(c) {
    const state = getCase();
    const moveCount = h("span", { class: "count-pill" });
    const moves = h("div", { class: "move-grid" });
    const drawMoves = () => {
      const s = getCase();
      moveCount.textContent = `${s.actions.length}/${c.limits.actions}`;
      moves.replaceChildren(...c.actions.map((a) => {
        const on = s.actions.includes(a.id);
        return h("button", { class: `move-card ${on ? "on" : ""}`, type: "button", "aria-pressed": String(on), onclick: () => {
          const now = getCase();
          if (now.actions.includes(a.id)) now.actions = now.actions.filter((x) => x !== a.id);
          else if (now.actions.length >= c.limits.actions) return toast(t("chStep3Lead").replace("{n}", c.limits.actions));
          else now.actions.push(a.id);
          setCase(now); drawMoves();
        } }, h("span", { class: "move-check", "aria-hidden": "true" }, on ? "✓" : ""), h("span", null, tx(a.text)));
      }));
    };
    drawMoves();

    const plan = h("textarea", { class: "input plan-input", id: "chPlan", maxlength: "3000", rows: "4", placeholder: t("chPlanPh") });
    plan.value = state.plan || "";
    plan.addEventListener("input", () => { const s = getCase(); s.plan = plan.value; setCase(s); });

    const caseList = h("ul", { class: "case-list" });
    const caseCount = h("span", { class: "count-pill" });
    const drawCase = () => {
      const s = getCase();
      caseCount.textContent = `${s.pins.length}/${c.limits.pins}`;
      caseList.replaceChildren(...(s.pins.length ? s.pins.map((p) => h("li", { class: "case-pin" },
        h("span", { class: "case-kind", "aria-hidden": "true" }, p.kind === "doc" ? "📄" : "👤"),
        h("a", { href: p.kind === "doc" ? `#/library/${encodeURIComponent(p.id)}` : "#/people" },
          h("span", { class: "sr-only" }, `${p.kind === "doc" ? t("chDoc") : t("chPerson")}: `), p.label),
        h("button", { class: "chip-x", type: "button", "aria-label": `${t("chUnpin")}: ${p.label}`, onclick: () => { togglePin(p.kind, p.id, p.label); drawCase(); } }, "×")))
        : [h("li", { class: "muted case-empty" }, t("chCaseEmpty"))]));
    };
    drawCase();

    const hints = (c.clues || []).map((clue) => h("li", { class: "hint" },
      h("span", { class: "hint-icon", "aria-hidden": "true" }, clue.search ? "🔎" : "👤"),
      h("div", null, h("p", null, tx(clue.text)),
        clue.search ? h("button", { class: "hint-btn", type: "button", onclick: () => openLibrarySearch(clue.search) }, `${t("chSearchFor")}: "${clue.search}" →`)
          : h("a", { class: "hint-btn", href: "#/people" }, `${t("chPeople")} →`))));

    const status = h("p", { class: "error-text", role: "alert" });
    const submit = h("button", { class: "btn", type: "button", onclick: async () => {
      const s = getCase();
      status.textContent = "";
      if (!s.pins.length && !s.actions.length && !s.plan.trim()) { status.textContent = t("chEmptyPlan"); return; }
      submit.disabled = true; submit.textContent = t("chSubmitting");
      try {
        const data = await api("POST", `/api/challenges/${encodeURIComponent(c.id)}/submit`, {
          pins: s.pins.map((p) => ({ kind: p.kind, id: p.id })), actions: s.actions, plan: s.plan,
          seconds: Math.round((Date.now() - s.started) / 1000), language: S.lang });
        lastVerdict = { id: c.id, data };
        setCase(null);
        renderVerdict(data);
      } catch (err) {
        status.textContent = err.message;
        submit.disabled = false; submit.textContent = `✓ ${t("chSubmit")}`;
      }
    } }, `✓ ${t("chSubmit")}`);

    show(h("div", { class: "challenge-page steps" },
      h("a", { class: "link-btn back-link", href: "#/challenges" }, "← ", t("chAll")),
      h("header", { class: "challenge-head" }, h("span", { class: "challenge-icon", "aria-hidden": "true" }, c.icon),
        h("div", null, h("h1", null, tx(c.title)), h("p", { class: "muted" }, `⏱ ~${c.minutes} ${t("chMin")} · ${c.mode === "ai" ? t("chModeAi") : t("chModeRules")}`))),
      whyLine(c.why),
      h("section", { class: "step card" },
        stepHead(1, t("chStep1")),
        h("div", { class: "scenario" }, c.scenario.map((line) => h("div", { class: "scenario-line" },
          h("span", { class: "avatar", style: `background:${line.from.color || "#e6f8ed"}`, "aria-hidden": "true" }, line.from.initials || "?"),
          h("div", { class: "scenario-bubble" }, h("strong", null, line.from.name, h("span", { class: "muted" }, ` · ${tx(line.from.role)}`)),
            h("p", null, tx(line.text)))))),
        h("div", { class: "objective" },
          h("p", { class: "objective-text" }, "🎯 ", tx(c.objective)),
          h("details", { class: "criteria-details" }, h("summary", null, t("chGoodPlan"), ` (${c.criteria.length})`),
            h("ul", { class: "criteria-preview" }, c.criteria.map((k) => h("li", null, tx(k.title), k.must ? h("span", { class: "tag tag-warn" }, t("chMust")) : null)))))),
      h("section", { class: "step card" },
        stepHead(2, t("chStep2"), t("chStep2Lead")),
        hints.length ? h("div", null, h("h3", { class: "field-label" }, `💡 ${t("chHints")}`), h("ul", { class: "hint-list" }, hints)) : null,
        h("div", { class: "explore-links" },
          h("a", { class: "btn btn-small btn-secondary", href: "#/library" }, "▦ ", t("chLib")),
          h("a", { class: "btn btn-small btn-secondary", href: "#/library/ask" }, "✦ ", t("chAsk")),
          h("a", { class: "btn btn-small btn-secondary", href: "#/people" }, "☺ ", t("chPeople"))),
        h("p", { class: "muted small-print" }, t("chDirectoryHint")),
        h("div", { class: "case-box" }, h("div", { class: "section-row" }, h("h3", null, "🗂 ", t("chCase")), caseCount), caseList)),
      h("section", { class: "step card" },
        h("div", { class: "section-row" }, stepHead(3, t("chStep3"), t("chStep3Lead").replace("{n}", c.limits.actions)), moveCount),
        moves,
        h("details", { class: "own-words", open: state.plan ? true : null }, h("summary", null, `✍ ${t("chOwnWords")}`),
          h("p", { class: "muted small-print" }, c.mode === "ai" ? t("chPlanAi") : t("chPlanRules")),
          h("label", { class: "sr-only", for: "chPlan" }, t("chPlan")), plan),
        h("div", { class: "submit-row" }, submit, status))));
  }

  // ------------------------------------------------------------------ verdict
  const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const link = (d) => h("a", { class: "source-chip", href: d.href }, d.kind === "doc" ? "📄 " : "👤 ",
    d.kind === "doc" ? tx(d.title) : `${d.name} · ${tx(d.role)}`);

  async function renderVerdict(r) {
    const progress = r.progress || { challenges: [] };
    const order = progress.challenges.map((c) => c.id);
    const next = progress.challenges[order.indexOf(r.challenge) + 1];
    const page = h("div", { class: "challenge-page verdict" },
      h("a", { class: "link-btn back-link", href: "#/challenges" }, "← ", t("chAll")),
      h("section", { class: `verdict-head card card--dark ${r.accepted ? "ok" : "fail"}` },
        h("div", { class: "verdict-stars", "aria-label": `${r.stars}/3 ${t("chStars")}` }, "★".repeat(r.stars), h("span", { class: "star-off" }, "☆".repeat(3 - r.stars))),
        h("h1", null, r.accepted ? t("chAccepted") : t("chRejected")),
        h("p", null, `${r.met} ${t("chOf")} ${r.total} ${t("chMet")}${r.seconds ? ` · ${t("chIn")} ${clock(r.seconds)}` : ""} · ${r.mode === "ai" ? t("chAiNote") : t("chRulesNote")}`),
        r.overall ? h("p", { class: "verdict-overall" }, r.overall) : null),
      r.new_part ? h("section", { class: "card reward-card" }, h("div", { class: "garage-stage small" }, car(progress.parts || [], r.reward.id)),
        h("div", null, h("span", { class: "field-label" }, `🔧 ${t("chNewPart")}`), h("strong", null, tx(r.reward.title)))) : null,
      h("ol", { class: "verdict-list" }, r.criteria.map((k) => h("li", { class: `verdict-item card ${k.met ? "met" : "missed"}` },
        h("div", { class: "verdict-title" }, h("span", { class: "verdict-mark", "aria-hidden": "true" }, k.met ? "✓" : "✗"),
          h("strong", null, h("span", { class: "sr-only" }, k.met ? "✓ " : "✗ "), tx(k.title)), k.must ? h("span", { class: "tag tag-warn" }, t("chMust")) : null),
        k.broken_by.length ? h("p", { class: "broken" }, `⚠ ${t("chBrokenBy")}: `, k.broken_by.map((b) => tx(b)).join(" · ")) : null,
        k.by_plan ? h("p", { class: "muted small-print" }, `✍ ${t("chByPlan")}`) : null,
        k.comment ? h("p", { class: "verdict-comment" }, k.comment) : null,
        h("p", null, h("span", { class: "field-label" }, `${t("chGood")}: `), tx(k.good)),
        k.used.length ? h("p", { class: "muted small-print" }, `${t("chUsed")}: `, k.used.map((d) => d.kind === "doc" ? tx(d.title) : d.name).join(", ")) : null,
        k.sources.length ? h("div", { class: "source-row" }, h("span", { class: "field-label" }, `${t("chWhere")}:`), k.sources.map(link)) : null))),
      r.moves.length ? h("section", { class: "card" }, h("h2", null, t("chYourMoves")),
        h("ul", { class: "move-feedback" }, r.moves.map((m) => h("li", { class: m.bad ? "bad" : "" },
          h("strong", null, m.bad ? "⚠ " : "✓ ", tx(m.text)), h("p", { class: "muted" }, tx(m.feedback)))))) : null,
      r.pins.length ? h("section", { class: "card" }, h("h2", null, "🗂 ", t("chYourCase")),
        h("ul", { class: "case-review" }, r.pins.map((p) => h("li", null, link(p),
          h("span", { class: p.useful ? "tag tag-green" : "tag tag-grey" }, p.useful ? `✓ ${t("chUseful")}` : t("chNotNeeded")))))) : null,
      r.plan ? h("section", { class: "card" }, h("h2", null, t("chYourPlan")), h("p", { class: "plan-echo" }, r.plan)) : null,
      h("details", { class: "card model-answer" }, h("summary", null, t("chModel")), h("p", null, tx(r.model_answer))),
      h("div", { class: "btn-row" },
        h("button", { class: "btn btn-secondary", type: "button", onclick: () => { lastVerdict = null; VIEWS.challenge(r.challenge); } }, "↺ ", t("chAgain")),
        next && next.unlocked ? h("a", { class: "btn", href: `#/challenge/${encodeURIComponent(next.id)}` }, t("chNext"), " →") : null,
        h("a", { class: "btn btn-secondary", href: "#/challenges" }, t("chAll"))));
    show(page);
    window.scrollTo(0, 0);
    if (r.stars === 3 && L.fx && L.fx.confetti) L.fx.confetti(page.querySelector(".verdict-head"));
  }

  document.addEventListener("DOMContentLoaded", () => setTimeout(updateDock, 0));
})();
