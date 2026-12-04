// "Drive through time": a side-scrolling drive through Škoda history with a quiz gate at the end of each era.
// Content: config/game/history.json (served without answers by GET /api/history). Each question is a milestone the
// server saves per user (POST /api/history/answer). Vehicles are simple shapes drawn here, no brand artwork.
// Uses the small API that journey.js exposes (window.LeaderHub) and the helpers play.js shares (L.fx).
(() => {
  "use strict";
  const L = window.LeaderHub;
  if (!L) return;
  const { h, t, tx, api, show, toast, VIEWS } = L;

  L.addText({
    en: {
      driveTitle: "Drive through time", driveLead: "130 years of Škoda history on one road: start on a bicycle, answer a question at the end of each era and finish in an electric car.",
      driveStart: "Start driving", driveRead: "Read the logbook", driveHowTitle: "How to play",
      driveHow1: "Hold → (or Gas) to drive and ← (or Brake) to slow down.",
      driveHow2: "Signs on the road tell the story and go into your logbook. Slow down in yellow safety zones: +20 points.",
      driveHow3: "At the end of each era a question pops up. Answer it right to earn the era's milestone: +100 points.",
      driveDevice: "Best on a computer with a keyboard. On a phone, use the two pedal buttons.",
      gas: "Gas", brake: "Brake", speed: "Speed", points: "Points", eraLabel: "Era", vehicle: "Vehicle",
      zoneSafe: "Safe driving in the zone +20", zoneFast: "Too fast in a safety zone", limit: "Safety zone",
      newVehicle: "New vehicle", gateTitle: "Milestone question", nextEra: "Next era", seeResults: "See results",
      rightAnswer: "Right! +100", wrongAnswer: "Not quite", forLeaders: "For leaders", readMore: "Read more",
      logbook: "Logbook", logEmpty: "Drive on: the events you pass are written here.", driveDone: "You made it to today!",
      driveStopped: "Drive finished", timeline: "Logbook", yourAnswer: "Your answer", answers: "Right answers",
      sources: "More about Škoda history", driveAgain: "Drive again", time: "Time",
      canvasLabel: "A road with your vehicle, signs and safety zones.", driveBack: "Back to games",
      soberNote: "A sober stage: no points race here, just the facts.",
      milestones: "milestones", milestoneTrack: "Your milestones", milestoneEarned: "Milestone earned",
      milestoneHad: "Milestone already earned", milestoneMissed: "No milestone this time. You can drive this era again later.",
      continueFrom: "Continue from", startOver: "Start from 1895", checking: "Checking…",
      practiceNote: "Only drives from 1895 to today count for your best score.", allEarned: "All milestones earned. Well done!",
      earnedTip: "Earned", triedTip: "Tried, not earned yet", todoTip: "Not reached yet", milestonesShort: "Milestones",
    },
    cs: {
      driveTitle: "Jízda časem", driveLead: "130 let historie Škody na jedné silnici: začnete na kole, na konci každé éry odpovíte na otázku a dojedete v elektromobilu.",
      driveStart: "Vyjet", driveRead: "Přečíst deník", driveHowTitle: "Jak hrát",
      driveHow1: "Držte → (nebo Plyn) pro jízdu a ← (nebo Brzda) pro zpomalení.",
      driveHow2: "Cedule u silnice vyprávějí příběh a zapisují se do deníku. Ve žlutých bezpečnostních zónách zpomalte: +20 bodů.",
      driveHow3: "Na konci každé éry vyskočí otázka. Správná odpověď vám dá milník éry: +100 bodů.",
      driveDevice: "Nejlépe na počítači s klávesnicí. Na telefonu použijte dvě tlačítka pedálů.",
      gas: "Plyn", brake: "Brzda", speed: "Rychlost", points: "Body", eraLabel: "Éra", vehicle: "Vůz",
      zoneSafe: "Bezpečná jízda v zóně +20", zoneFast: "Příliš rychle v bezpečnostní zóně", limit: "Bezpečnostní zóna",
      newVehicle: "Nový vůz", gateTitle: "Otázka o milník", nextEra: "Další éra", seeResults: "Výsledky",
      rightAnswer: "Správně! +100", wrongAnswer: "Tak docela ne", forLeaders: "Pro lídry", readMore: "Více informací",
      logbook: "Deník", logEmpty: "Jeďte dál: události, které minete, se zapíší sem.", driveDone: "Dojeli jste až do současnosti!",
      driveStopped: "Jízda skončila", timeline: "Deník", yourAnswer: "Vaše odpověď", answers: "Správné odpovědi",
      sources: "Více o historii Škody", driveAgain: "Jet znovu", time: "Čas",
      canvasLabel: "Silnice s vaším vozem, cedulemi a bezpečnostními zónami.", driveBack: "Zpět ke hrám",
      soberNote: "Klidná etapa: žádný závod o body, jen fakta.",
      milestones: "milníků", milestoneTrack: "Vaše milníky", milestoneEarned: "Milník získán",
      milestoneHad: "Milník už máte", milestoneMissed: "Tentokrát bez milníku. Tuto éru můžete projet znovu později.",
      continueFrom: "Pokračovat od", startOver: "Začít od roku 1895", checking: "Kontroluji…",
      practiceNote: "Do rekordu se počítají jen jízdy od roku 1895 do současnosti.", allEarned: "Všechny milníky získány. Výborně!",
      earnedTip: "Získáno", triedTip: "Zkoušeno, zatím nezískáno", todoTip: "Zatím nedosaženo", milestonesShort: "Milníky",
    },
  });

  const ERA_LENGTH = 3600;               // world pixels per era
  const ZONE = [0.42, 0.56];             // safety zone, as a share of the era
  const ZONE_LIMIT = 0.6;                // share of the vehicle's top speed allowed in the zone
  const ZONE_GRACE = 0.08;               // small tolerance above the limit, so a short overshoot is forgiven
  const zoneLimitKmh = (e) => Math.round((e.vehicle.top_kmh * ZONE_LIMIT) / 5) * 5;
  const COMBUSTION = new Set(["motorcycle", "veteran", "twenties", "thirties", "fifties", "sixties", "eighties", "nineties"]);
  const SKIES = {
    sepia: { top: "#e7d3a8", bottom: "#f7eedb", far: "#cbb68b", near: "#b49d70", road: "#a88f62", grass: "#c2ab79", factory: "#9c8459", tree: "#7d8a4f", cloud: "rgba(255,250,235,0.8)" },
    classic: { top: "#cfe3ef", bottom: "#f2f7f3", far: "#a6c9ae", near: "#7fae8f", road: "#5b5f5d", grass: "#86b493", factory: "#8a9a92", tree: "#4f8a5f", cloud: "rgba(255,255,255,0.85)" },
    war: { top: "#868a88", bottom: "#c4c6c3", far: "#767b78", near: "#626764", road: "#4d504e", grass: "#6e736f", factory: "#5a5e5b", tree: "#565b57", cloud: "rgba(90,94,92,0.55)" },
    modern: { top: "#a9d4f5", bottom: "#eef7fb", far: "#8ec7a1", near: "#5ea377", road: "#4a4e4c", grass: "#6fb185", factory: "#9fb1aa", tree: "#3f8a5a", cloud: "rgba(255,255,255,0.9)" },
    electric: { top: "#134e3d", bottom: "#b7dcce", far: "#27876f", near: "#006149", road: "#2f3432", grass: "#1f7a5f", factory: "#0e3a2f", tree: "#0e5c45", cloud: "rgba(200,255,228,0.35)" },
  };

  const D = { data: null, progress: null, phase: "start", startEra: 0, era: 0, x: 0, v: 0, gas: false, brake: false, score: 0,
    answers: [], seen: new Set(), zone: { broken: false, done: false }, time: 0, last: 0, raf: 0, ctx: null, canvas: null,
    w: 0, h: 0, puffs: [], banner: null, hudAt: 0, dialog: null };
  const reduced = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const yearText = (year) => (typeof year === "string" ? year : tx(year));
  const era = () => D.data.eras[D.era];
  const vmax = (e = era()) => 260 + 2.2 * e.vehicle.top_kmh;
  const starsFor = (right, total) => { const share = total ? right / total : 0; return share >= 0.9 ? 3 : share >= 0.7 ? 2 : share >= 0.5 ? 1 : 0; };
  const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const active = () => location.hash.startsWith("#/drive");
  const milestone = (e) => (D.progress && D.progress.milestones[e.id]) || null;
  const firstOpenEra = () => D.data.eras.findIndex((e) => !(milestone(e) && milestone(e).right));

  async function load() {
    const data = await api("GET", "/api/history"); // fresh progress every time the game opens
    D.data = data;
    D.progress = data.progress;
    return data;
  }
  L.driveProgress = async () => (await load()).progress;

  VIEWS.drive = async () => {
    stopLoop();
    closeDialog();
    if (!D.data) show(h("div", { class: "state-panel" }, h("div", { class: "spinner", "aria-hidden": "true" })));
    try { await load(); } catch (err) { return show(h("div", { class: "state-panel", role: "alert" }, h("strong", null, err.message))); }
    renderStart();
  };

  // ------------------------------------------------------------------ milestones
  function milestoneTrack(current = -1) {
    const eras = D.data.eras;
    return h("ol", { class: "ms-track", "aria-label": t("milestoneTrack") }, eras.map((e, i) => {
      const m = milestone(e);
      const state = m && m.right ? "earned" : m ? "tried" : "todo";
      const tip = { earned: t("earnedTip"), tried: t("triedTip"), todo: t("todoTip") }[state];
      return h("li", { class: `ms ${state} ${i === current ? "current" : ""}`, title: `${e.years} · ${tx(e.title)}: ${tip}` },
        h("span", { class: "ms-dot", "aria-hidden": "true" }, state === "earned" ? "✓" : state === "tried" ? "✗" : String(i + 1)),
        h("span", { class: "ms-year" }, e.years.split(/[–-]/)[0]),
        h("span", { class: "sr-only" }, `${tx(e.title)}: ${tip}`));
    }));
  }

  function milestoneSummary() {
    const p = D.progress;
    return h("p", { class: "ms-count" }, h("strong", null, `🏅 ${p.earned}/${p.total}`), " ", t("milestones"));
  }

  // ------------------------------------------------------------------ start screen
  function renderStart() {
    D.phase = "start";
    const p = D.progress;
    const open = firstOpenEra();
    const resume = p.earned > 0 && open > 0;
    const best = p.best;
    show(h("div", { class: "week-page" }, h("section", { class: "card drive-start" },
      h("p", { class: "eyebrow" }, "🚲 → 🚗 → ⚡ ", t("driveTitle")),
      h("h1", null, tx(D.data.title)),
      h("p", { class: "lead" }, tx(D.data.intro)),
      h("div", { class: "ms-box" },
        h("div", { class: "ms-head" }, h("h2", { class: "card-title" }, t("milestoneTrack")), milestoneSummary()),
        milestoneTrack(),
        open < 0 ? h("p", { class: "muted small-print" }, "🏆 ", t("allEarned")) : null),
      h("h2", { class: "card-title" }, t("driveHowTitle")),
      h("ul", { class: "drive-how" }, h("li", null, t("driveHow1")), h("li", null, t("driveHow2")), h("li", null, t("driveHow3"))),
      h("p", { class: "muted small-print" }, "💻 ", t("driveDevice")),
      best ? h("p", null, `${t("speedBest")}: `, h("strong", null, `${best.score}`), " · ", L.fx ? L.fx.stars(starsFor(best.right, p.total)) : null) : null,
      h("div", { class: "btn-row" },
        resume
          ? h("button", { class: "btn", type: "button", onclick: () => startRun(open) }, "▶ ", `${t("continueFrom")} ${D.data.eras[open].years.split(/[–-]/)[0]}`)
          : h("button", { class: "btn", type: "button", onclick: () => startRun(0) }, "▶ ", t("driveStart")),
        resume ? h("button", { class: "btn btn-secondary", type: "button", onclick: () => startRun(0) }, "↺ ", t("startOver")) : null,
        h("button", { class: "btn btn-secondary", type: "button", onclick: () => renderTimeline(false) }, "📜 ", t("driveRead")),
        h("a", { class: "btn btn-secondary", href: "#/play" }, t("driveBack"))),
      resume ? h("p", { class: "muted small-print" }, t("practiceNote")) : null)));
    window.scrollTo(0, 0);
  }

  // ------------------------------------------------------------------ the drive
  function startRun(from = 0) {
    Object.assign(D, { startEra: from, era: from, x: 0, v: 0, gas: false, brake: false, score: 0, answers: [], seen: new Set(), time: 0, puffs: [], banner: null });
    D.zone = { broken: false, done: false };
    renderDrive();
  }

  function renderDrive() {
    D.phase = "drive";
    const e = era();
    const canvas = h("canvas", { class: "drive-canvas", role: "img", "aria-label": t("canvasLabel") });
    const pedal = (kind, label, icon) => h("button", { class: `pedal pedal-${kind}`, type: "button", "aria-label": label,
      onpointerdown: (ev) => { ev.preventDefault(); D[kind] = true; ev.currentTarget.setPointerCapture?.(ev.pointerId); },
      onpointerup: () => { D[kind] = false; }, onpointercancel: () => { D[kind] = false; }, onlostpointercapture: () => { D[kind] = false; },
      oncontextmenu: (ev) => ev.preventDefault() }, icon, h("span", null, label));
    const hud = h("div", { class: "drive-hud" },
      h("div", { class: "drive-era" }, h("span", { class: "eyebrow" }, `${t("eraLabel")} ${D.era + 1}/${D.data.eras.length} · ${e.years}`),
        h("strong", null, tx(e.title))),
      h("div", { class: "drive-stats" },
        h("span", null, h("small", null, t("vehicle")), h("b", null, tx(e.vehicle.name))),
        h("span", null, h("small", null, t("speed")), h("b", { id: "driveSpeed" }, "0 km/h")),
        h("span", null, h("small", null, t("points")), h("b", { id: "driveScore" }, String(D.score))),
        h("span", null, h("small", null, t("milestonesShort")), h("b", { id: "driveMilestones" }, `🏅 ${D.progress.earned}/${D.progress.total}`))));
    const progress = h("div", { class: "drive-progress", "aria-hidden": "true" }, h("span", { id: "driveProgress" }));
    show(h("div", { class: `drive-page ${e.sober ? "sober" : ""}` },
      h("div", { class: "drive-top" }, h("button", { type: "button", class: "link-btn", onclick: () => { stopLoop(); renderStart(); } }, "← ", t("driveTitle")), progress),
      hud,
      h("div", { class: "drive-stage" }, canvas,
        h("div", { class: "drive-titlecard", "aria-hidden": "true" }, h("small", null, e.years), h("strong", null, tx(e.title)), h("span", null, `${e.sober ? "🕯" : "✨"} ${tx(e.vehicle.name)}`)),
        h("div", { class: "drive-caption", id: "driveCaption", "aria-hidden": "true" }),
        h("div", { class: "drive-banner", id: "driveBanner", role: "status" })),
      h("div", { class: "drive-panel", id: "drivePanel" },
        h("div", { class: "pedals" }, pedal("brake", t("brake"), "◀"), pedal("gas", t("gas"), "▶")),
        e.sober ? h("p", { class: "muted small-print" }, "🕯 ", t("soberNote")) : h("p", { class: "muted small-print drive-hint" }, t("driveHow2"))),
      h("section", { class: "card drive-facts" }, h("h2", { class: "card-title" }, "📜 ", t("logbook")), runLog())));
    window.scrollTo(0, 0);
    setupCanvas(canvas);
    if (D.banner) showBanner(D.banner);
    startLoop();
  }

  // The logbook of this drive: newest first, grouped by era.
  function runLog() {
    const items = [];
    for (let i = D.era; i >= D.startEra; i -= 1) {
      const e = D.data.eras[i];
      const seen = e.facts.map((fact, j) => [fact, j]).filter(([, j]) => D.seen.has(`${e.id}:${j}`)).reverse();
      if (!seen.length) continue;
      items.push(h("li", { class: "log-era" }, `${e.years} · ${tx(e.title)}`));
      seen.forEach(([fact]) => items.push(logItem(fact)));
    }
    return h("ol", { class: "drive-log", id: "driveLog", "aria-live": "polite" },
      items.length ? items : h("li", { class: "log-empty muted" }, t("logEmpty")));
  }

  function logItem(fact) {
    return h("li", { class: "log-entry" }, h("span", { class: "fact-year" }, yearText(fact.year)),
      h("div", { class: "log-text" }, h("strong", null, tx(fact.text)), fact.detail ? h("p", null, tx(fact.detail)) : null));
  }

  function setupCanvas(canvas) {
    D.canvas = canvas;
    D.ctx = canvas.getContext("2d");
    const fit = () => {
      if (!canvas.isConnected) return;
      const width = canvas.parentElement.clientWidth;
      const height = width < 600 ? 230 : 300;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.height = `${height}px`;
      D.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      D.w = width; D.h = height;
      draw();
    };
    fit();
    if (window.ResizeObserver) new ResizeObserver(fit).observe(canvas.parentElement);
  }

  function startLoop() {
    stopLoop();
    D.last = performance.now();
    const tick = (time) => {
      if (!active() || !D.canvas || !D.canvas.isConnected || D.phase !== "drive") { D.raf = 0; return; }
      const dt = Math.min(0.05, (time - D.last) / 1000);
      D.last = time;
      step(dt);
      draw();
      D.raf = requestAnimationFrame(tick);
    };
    D.raf = requestAnimationFrame(tick);
  }
  function stopLoop() { if (D.raf) cancelAnimationFrame(D.raf); D.raf = 0; }
  const now = () => performance.now();

  function step(dt) {
    const e = era();
    const top = vmax(e);
    if (D.gas && !D.brake) D.v = Math.min(top, D.v + top * 0.9 * dt);
    else if (D.brake) D.v = Math.max(0, D.v - top * 1.8 * dt);
    else D.v = Math.max(0, D.v - top * 0.25 * dt);
    D.x += D.v * dt;
    D.time += dt;

    // Signs: each event goes into the logbook as you pass it; the headline shows over the road.
    e.facts.forEach((fact, i) => {
      const key = `${e.id}:${i}`;
      if (!D.seen.has(key) && D.x >= factPos(e, i)) {
        D.seen.add(key);
        const log = document.getElementById("driveLog");
        if (log) log.replaceWith(runLog());
        const caption = document.getElementById("driveCaption");
        if (caption) {
          caption.replaceChildren(h("span", { class: "fact-year" }, yearText(fact.year)), h("span", null, tx(fact.text)));
          caption.classList.add("show");
        }
      }
    });

    // Safety zone: stay under the limit from start to end.
    const zStart = ZONE[0] * ERA_LENGTH;
    const zEnd = ZONE[1] * ERA_LENGTH;
    D.inZone = !e.sober && D.x >= zStart && D.x <= zEnd;
    if (!e.sober && !D.zone.warned && D.x >= zStart - 450) {
      D.zone.warned = true;
      showBanner({ text: `⚠ ${t("limit")}: ${zoneLimitKmh(e)} km/h` });
    }
    if (!e.sober && !D.zone.done && D.inZone && D.v > top * (ZONE_LIMIT + ZONE_GRACE) && !D.zone.broken) {
      D.zone.broken = true;
      showBanner({ text: `⚠ ${t("zoneFast")}`, bad: true });
    }
    if (!e.sober && !D.zone.done && D.x > zEnd) {
      D.zone.done = true;
      if (!D.zone.broken) { D.score += 20; showBanner({ text: `✓ ${t("zoneSafe")}` }); }
    }

    // Exhaust puffs for engines.
    if (!reduced() && COMBUSTION.has(e.vehicle.kind) && D.gas && Math.random() < 0.35) D.puffs.push({ x: D.x - 70, y: 0, life: 1 });
    D.puffs.forEach((p) => { p.life -= dt * 1.2; p.y -= dt * 18; p.x -= dt * 30; });
    D.puffs = D.puffs.filter((p) => p.life > 0);

    if (now() - D.hudAt > 100) updateHud(top, e);
    if (D.x >= ERA_LENGTH) { D.x = ERA_LENGTH; D.v = 0; D.gas = D.brake = false; updateHud(top, e); openGate(); }
  }

  function updateHud(top, e) {
    D.hudAt = now();
    const speed = document.getElementById("driveSpeed");
    if (speed) {
      speed.textContent = `${Math.round((D.v / top) * e.vehicle.top_kmh)} km/h`;
      speed.parentElement.classList.toggle("over", Boolean(D.inZone && D.v > top * ZONE_LIMIT));
      speed.parentElement.classList.toggle("zone", Boolean(D.inZone));
    }
    const score = document.getElementById("driveScore");
    if (score) score.textContent = String(D.score);
    const bar = document.getElementById("driveProgress");
    if (bar) bar.style.width = `${((D.era + Math.min(1, D.x / ERA_LENGTH)) / D.data.eras.length) * 100}%`;
  }

  function showBanner(banner) {
    D.banner = banner;
    const node = document.getElementById("driveBanner");
    if (!node) return;
    node.textContent = banner.text;
    node.className = `drive-banner show ${banner.bad ? "bad" : ""}`;
    clearTimeout(showBanner.timer);
    showBanner.timer = setTimeout(() => { node.className = "drive-banner"; D.banner = null; }, 2200);
  }

  const factPos = (e, i) => ((i + 1) / (e.facts.length + 1)) * ERA_LENGTH * 0.94;

  // ------------------------------------------------------------------ gate: one milestone question per era, in a popup
  function closeDialog() {
    if (D.dialog) { const dialog = D.dialog; D.dialog = null; if (dialog.open) dialog.close(); dialog.remove(); }
    document.querySelector(".drive-page")?.classList.remove("gate-open");
  }

  function openGate() {
    D.phase = "gate";
    draw();
    closeDialog();
    const e = era();
    const q = e.question;
    document.querySelector(".drive-page")?.classList.add("gate-open"); // hides the logbook behind the popup
    const card = h("div", { class: "gate-card" },
      h("p", { class: "eyebrow" }, "🏁 ", t("gateTitle"), " · ", `${D.era + 1}/${D.data.eras.length}`, " · ", e.years),
      h("h2", { id: "gateQuestion" }, tx(q.text)),
      h("div", { class: "options" }, q.options.map((option, i) => h("button", { class: "option", type: "button", onclick: () => answerGate(i) }, tx(option)))));
    const dialog = h("dialog", { class: "gate-dialog", "aria-labelledby": "gateQuestion" }, card);
    dialog.addEventListener("cancel", (event) => { // Escape: not before answering; afterwards it means "next"
      event.preventDefault();
      if (D.phase === "answer") goOn();
    });
    D.dialog = dialog;
    document.body.append(dialog);
    dialog.showModal();
    card.querySelector(".option").focus();
  }

  async function answerGate(choice) {
    if (D.phase !== "gate" || !D.dialog) return;
    const e = era();
    const q = e.question;
    const card = D.dialog.querySelector(".gate-card");
    D.phase = "checking";
    card.querySelectorAll(".option").forEach((b) => { b.disabled = true; });
    card.setAttribute("aria-busy", "true");
    let result;
    try {
      result = await api("POST", "/api/history/answer", { era: e.id, choice });
    } catch (err) {
      D.phase = "gate";
      card.removeAttribute("aria-busy");
      card.querySelectorAll(".option").forEach((b) => { b.disabled = false; });
      if (toast) toast(err.message);
      return;
    }
    if (!D.dialog) return; // the player left the page meanwhile
    D.progress = result.progress;
    const right = result.right;
    if (right) D.score += 100;
    D.answers[D.era] = { choice, right };
    D.phase = "answer";
    const last = D.era + 1 >= D.data.eras.length;
    const m = result.new_milestone
      ? h("p", { class: "gate-milestone earned" }, "🏅 ", h("strong", null, t("milestoneEarned")), ` · ${D.progress.earned}/${D.progress.total}`)
      : right ? h("p", { class: "gate-milestone" }, "🏅 ", t("milestoneHad"), ` · ${D.progress.earned}/${D.progress.total}`)
        : h("p", { class: "gate-milestone missed" }, t("milestoneMissed"));
    const answered = h("div", { class: `gate-card answered ${right ? "good" : "bad"}` },
      h("p", { class: "eyebrow" }, "🏁 ", t("gateTitle"), " · ", `${D.era + 1}/${D.data.eras.length}`, " · ", e.years),
      h("h2", { id: "gateQuestion" }, tx(q.text)),
      h("div", { class: "options" }, q.options.map((option, i) => h("button", {
        class: `option ${i === result.correct ? "correct" : i === choice ? "wrong" : ""}`, type: "button", disabled: true }, tx(option)))),
      h("p", { class: "gate-verdict", role: "status" }, right ? `✅ ${t("rightAnswer")}` : `💡 ${t("wrongAnswer")}`),
      m,
      result.explanation ? h("p", null, tx(result.explanation)) : null,
      h("div", { class: "lesson" }, h("strong", null, "🧭 ", t("forLeaders"), ": "), tx(e.lesson)),
      linkList(e.links),
      h("div", { class: "btn-row" }, h("button", { class: "btn", type: "button", onclick: goOn }, last ? t("seeResults") : `${t("nextEra")} →`)));
    card.replaceWith(answered);
    const hud = document.getElementById("driveMilestones");
    if (hud) hud.textContent = `🏅 ${D.progress.earned}/${D.progress.total}`;
    updateHud(vmax(e), e);
    answered.querySelector(".btn").focus();
    if (right && !e.sober && !reduced() && L.fx) L.fx.confetti(answered);
  }

  function goOn() {
    if (D.phase !== "answer") return;
    closeDialog();
    if (D.era + 1 >= D.data.eras.length) finish(); else nextEra();
  }

  function linkList(links) {
    if (!links || !links.length) return null;
    return h("div", { class: "drive-links" }, h("span", { class: "field-label" }, "🔗 ", t("readMore")),
      h("ul", null, links.map((link) => h("li", null, h("a", { href: link.url, target: "_blank", rel: "noopener noreferrer" }, link.label, " ↗")))));
  }

  function nextEra() {
    D.era += 1;
    D.x = 0; D.v = 0; D.puffs = [];
    D.zone = { broken: false, done: false };
    D.banner = { text: `✨ ${t("newVehicle")}: ${tx(era().vehicle.name)}` };
    renderDrive();
  }

  // ------------------------------------------------------------------ results and logbook
  async function finish() {
    stopLoop();
    const played = D.answers.filter(Boolean);
    const right = played.filter((a) => a.right).length;
    const full = D.startEra === 0 && played.length === D.data.eras.length;
    let isBest = false;
    try {
      const result = await api("POST", "/api/history/finish", { score: D.score, right, time: Math.round(D.time), full });
      D.progress = result.progress;
      isBest = result.new_best;
    } catch (err) { if (toast) toast(err.message); }
    renderTimeline(true, { right, total: played.length, stars: starsFor(right, played.length), isBest, full });
  }

  function renderTimeline(played, result) {
    D.phase = "end";
    closeDialog();
    const head = played
      ? h("section", { class: "card speed-card recap passed" },
        h("p", { class: "eyebrow" }, "🏁 ", t("driveTitle")),
        h("h1", null, result.full ? t("driveDone") : t("driveStopped")),
        h("p", { class: "recap-stars", "aria-label": `${result.stars}/3` }, "★".repeat(result.stars), h("span", { class: "star-off" }, "☆".repeat(3 - result.stars))),
        h("div", { class: "splash-stats" },
          h("div", null, h("strong", null, String(D.score)), h("span", null, result.isBest ? `🏆 ${t("newBest")}` : t("points"))),
          h("div", null, h("strong", null, `${result.right}/${result.total}`), h("span", null, t("answers"))),
          h("div", null, h("strong", null, `${D.progress.earned}/${D.progress.total}`), h("span", null, `🏅 ${t("milestonesShort")}`)),
          h("div", null, h("strong", null, fmtTime(D.time)), h("span", null, t("time")))),
        milestoneTrack(),
        result.full ? null : h("p", { class: "muted small-print" }, t("practiceNote")),
        h("div", { class: "btn-row" },
          h("button", { class: "btn", type: "button", onclick: () => renderStart() }, "↺ ", t("driveAgain")),
          h("a", { class: "btn btn-secondary", href: "#/play" }, t("driveBack"))))
      : h("section", { class: "card drive-start" },
        h("p", { class: "eyebrow" }, "📜 ", t("timeline")),
        h("h1", null, tx(D.data.title)),
        h("div", { class: "ms-box" }, h("div", { class: "ms-head" }, h("h2", { class: "card-title" }, t("milestoneTrack")), milestoneSummary()), milestoneTrack()),
        h("div", { class: "btn-row" }, h("button", { class: "btn", type: "button", onclick: () => renderStart() }, "▶ ", t("driveStart")),
          h("a", { class: "btn btn-secondary", href: "#/play" }, t("driveBack"))));
    const eras = D.data.eras.map((e, i) => {
      const m = milestone(e);
      const answer = played ? D.answers[i] : null;
      return h("li", { class: `timeline-era ${e.sober ? "sober" : ""}` },
        h("div", { class: "timeline-years" }, e.years),
        h("div", { class: "timeline-body" },
          h("h3", null, tx(e.title), " ", h("span", { class: "muted" }, `· ${tx(e.vehicle.name)}`),
            m && m.right ? h("span", { class: "status-chip status-met" }, "🏅 ", t("earnedTip")) : null,
            answer && !answer.right ? h("span", { class: "status-chip status-not_met" }, "✗") : null),
          h("ol", { class: "timeline-facts" }, e.facts.map((fact) => h("li", null,
            h("strong", null, yearText(fact.year), " – ", tx(fact.text)), fact.detail ? h("p", null, tx(fact.detail)) : null))),
          h("p", { class: "lesson" }, h("strong", null, "🧭 ", t("forLeaders"), ": "), tx(e.lesson)),
          linkList(e.links)));
    });
    show(h("div", { class: "week-page drive-end" }, head,
      h("section", { class: "card" }, h("h2", { class: "card-title" }, "📜 ", t("timeline")), h("ol", { class: "timeline" }, eras)),
      h("section", { class: "card" }, h("h2", { class: "card-title" }, "🔗 ", t("sources")),
        h("ul", { class: "drive-sources" }, D.data.sources.map((s) => h("li", null, h("a", { href: s.url, target: "_blank", rel: "noopener noreferrer" }, s.label, " ↗")))))));
    window.scrollTo(0, 0);
    if (played && result.stars >= 2 && !reduced() && L.fx) L.fx.confetti(head);
  }

  // ------------------------------------------------------------------ keyboard
  const GAS_KEYS = new Set(["ArrowRight", "ArrowUp", "d", "D", "w", "W"]);
  const BRAKE_KEYS = new Set(["ArrowLeft", "ArrowDown", "a", "A", "s", "S", " "]);
  function onKey(event, down) {
    if (!active() || D.phase !== "drive") return;
    if (event.target && /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) return;
    if (GAS_KEYS.has(event.key)) { D.gas = down; event.preventDefault(); }
    else if (BRAKE_KEYS.has(event.key)) { D.brake = down; event.preventDefault(); }
  }
  window.addEventListener("keydown", (event) => onKey(event, true));
  window.addEventListener("keyup", (event) => onKey(event, false));
  window.addEventListener("blur", () => { D.gas = D.brake = false; });
  window.addEventListener("hashchange", () => { if (!active()) { closeDialog(); stopLoop(); } });
  document.addEventListener("visibilitychange", () => { D.gas = D.brake = false; D.last = performance.now(); });

  // ------------------------------------------------------------------ drawing
  function draw() {
    const ctx = D.ctx;
    if (!ctx || !D.w || !D.data) return;
    const e = era();
    const pal = SKIES[e.sky] || SKIES.classic;
    const W = D.w;
    const H = D.h;
    const ground = H - 58;
    const still = reduced();
    const speedShare = D.v / vmax(e);
    const carX = W * 0.26 + (still ? 0 : speedShare * W * 0.06); // leans forward a little at speed
    const cam = D.x - carX;

    const sky = ctx.createLinearGradient(0, 0, 0, ground);
    sky.addColorStop(0, pal.top);
    sky.addColorStop(1, pal.bottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    if (e.sky === "electric") { ctx.fillStyle = "rgba(120,250,174,0.9)"; ctx.beginPath(); ctx.arc(W * 0.82, 52, 18, 0, Math.PI * 2); ctx.fill(); }
    else if (e.sky !== "war") { ctx.fillStyle = "rgba(255,244,200,0.9)"; ctx.beginPath(); ctx.arc(W * 0.82, 50, 20, 0, Math.PI * 2); ctx.fill(); }
    clouds(ctx, W, still ? 0 : cam * 0.06 + D.time * 6, pal.cloud);

    hills(ctx, W, ground, still ? 0 : cam * 0.15, pal.far, 46, 0.006);
    factories(ctx, W, ground, still ? 0 : cam * 0.4, pal.factory, e);
    hills(ctx, W, ground, still ? 0 : cam * 0.3, pal.near, 26, 0.011);
    roadside(ctx, W, ground, cam * 0.85, pal, e);

    ctx.fillStyle = pal.grass;
    ctx.fillRect(0, ground, W, H - ground);
    ctx.fillStyle = pal.road;
    ctx.fillRect(0, ground + 8, W, 34);
    ctx.fillStyle = "rgba(255,255,255,0.25)"; // kerb
    ctx.fillRect(0, ground + 6, W, 2);
    // safety zone
    const z0 = ZONE[0] * ERA_LENGTH - cam;
    const z1 = ZONE[1] * ERA_LENGTH - cam;
    if (!e.sober && z1 > 0 && z0 < W) {
      ctx.fillStyle = "rgba(255,196,0,0.45)";
      ctx.fillRect(Math.max(0, z0), ground + 8, Math.min(W, z1) - Math.max(0, z0), 34);
      limitSign(ctx, z0, ground, zoneLimitKmh(e), D.zone.broken);
    }
    // lane dashes
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    const dash = 60;
    for (let x = -((cam % dash) + dash) % dash; x < W; x += dash) ctx.fillRect(x, ground + 24, 28, 3);

    // event signs
    e.facts.forEach((fact, i) => {
      const sx = factPos(e, i) - cam;
      if (sx > -90 && sx < W + 90) sign(ctx, sx, ground, yearText(fact.year), D.seen.has(`${e.id}:${i}`));
    });
    // the milestone gate at the end of the era
    const gx = ERA_LENGTH - cam + 40;
    if (gx < W + 80) gate(ctx, gx, ground, milestone(e));

    // puffs
    D.puffs.forEach((p) => {
      ctx.fillStyle = `rgba(160,160,160,${p.life * 0.5})`;
      ctx.beginPath(); ctx.arc(p.x - cam, ground + 14 + p.y, 6 + (1 - p.life) * 8, 0, Math.PI * 2); ctx.fill();
    });

    // speed streaks
    if (!still && speedShare > 0.55) {
      ctx.strokeStyle = `rgba(255,255,255,${(speedShare - 0.55) * 0.9})`;
      ctx.lineWidth = 2;
      for (let k = 0; k < 5; k += 1) {
        const y = ground - 70 + k * 17;
        const x = ((k * 173 - D.x * 1.3) % W + W) % W;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 40 * speedShare, y); ctx.stroke();
      }
    }

    const scale = W < 600 ? 0.8 : 1;
    const bob = still || D.v < 1 ? 0 : Math.sin(D.x / 22) * (e.vehicle.kind === "veteran" || e.vehicle.kind === "bicycle" ? 1.6 : 0.9);
    vehicle(ctx, e.vehicle, carX, ground + 26 + bob, D.x / 14, scale);
  }

  function clouds(ctx, W, offset, color) {
    ctx.fillStyle = color;
    const gap = 330;
    for (let k = Math.floor(offset / gap) - 1; k * gap - offset < W + gap; k += 1) {
      const x = k * gap - offset;
      const y = 34 + ((k * 37) % 4 + 4) % 4 * 12;
      const s = 0.8 + (((k * 53) % 5 + 5) % 5) * 0.12;
      ctx.beginPath();
      ctx.ellipse(x, y, 34 * s, 11 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 20 * s, y - 7 * s, 22 * s, 11 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(x - 18 * s, y - 4 * s, 18 * s, 9 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Trees by the road in the early eras, street lamps later, charging posts in the electric era.
  function roadside(ctx, W, ground, offset, pal, e) {
    const gap = 210;
    for (let k = Math.floor(offset / gap) - 1; k * gap - offset < W + gap; k += 1) {
      const x = k * gap - offset + (((k * 71) % 60 + 60) % 60);
      if (e.sky === "electric" && k % 3 === 0) {
        ctx.fillStyle = "#e9f5ef"; roundRect(ctx, x - 7, ground - 34, 14, 34, 3); ctx.fill();
        ctx.fillStyle = "#78faae"; ctx.fillRect(x - 4, ground - 28, 8, 4);
      } else if ((e.sky === "modern" || e.sky === "electric") && k % 2 === 0) {
        ctx.fillStyle = "#3d4442"; ctx.fillRect(x - 2, ground - 70, 4, 70); ctx.fillRect(x - 2, ground - 70, 18, 3);
        ctx.fillStyle = e.sky === "electric" ? "#78faae" : "#fff3b0"; ctx.fillRect(x + 10, ground - 68, 8, 3);
      } else {
        const r = 14 + (((k * 29) % 8) + 8) % 8;
        ctx.fillStyle = "#5b4a32"; ctx.fillRect(x - 2, ground - 22, 4, 22);
        ctx.fillStyle = pal.tree;
        ctx.beginPath(); ctx.arc(x, ground - 22 - r * 0.7, r, 0, Math.PI * 2); ctx.fill();
        if (e.sky !== "war") { ctx.fillStyle = "rgba(255,255,255,0.12)"; ctx.beginPath(); ctx.arc(x - r * 0.3, ground - 26 - r, r * 0.45, 0, Math.PI * 2); ctx.fill(); }
      }
    }
  }

  function hills(ctx, W, ground, offset, color, amp, freq) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, ground);
    for (let x = 0; x <= W; x += 8) {
      const wx = x + offset;
      ctx.lineTo(x, ground - amp * (0.6 + 0.4 * Math.sin(wx * freq) * Math.cos(wx * freq * 0.37)));
    }
    ctx.lineTo(W, ground);
    ctx.closePath();
    ctx.fill();
  }

  function factories(ctx, W, ground, offset, color, e) {
    const gap = 520;
    ctx.fillStyle = color;
    for (let k = Math.floor(offset / gap) - 1; k * gap - offset < W + gap; k += 1) {
      const x = k * gap - offset + 120;
      const wide = 150;
      ctx.fillRect(x, ground - 46, wide, 46);
      for (let s = 0; s < 4; s += 1) { // saw-tooth roof
        ctx.beginPath(); ctx.moveTo(x + s * 37, ground - 46); ctx.lineTo(x + s * 37, ground - 62); ctx.lineTo(x + s * 37 + 37, ground - 46); ctx.fill();
      }
      if (e.sky !== "electric") { ctx.fillRect(x + wide - 26, ground - 92, 12, 46); }
      else { ctx.fillStyle = "rgba(120,250,174,0.8)"; ctx.fillRect(x + 10, ground - 30, wide - 20, 4); ctx.fillStyle = color; }
    }
  }

  function sign(ctx, x, ground, year, seen) {
    ctx.fillStyle = "#5b4a32";
    ctx.fillRect(x - 2, ground - 44, 4, 52);
    ctx.fillStyle = seen ? "#176b48" : "#ffffff";
    ctx.strokeStyle = "#0e3a2f";
    ctx.lineWidth = 2;
    const w = Math.max(56, year.length * 8 + 18);
    roundRect(ctx, x - w / 2, ground - 78, w, 32, 6);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = seen ? "#ffffff" : "#0e3a2f";
    ctx.font = "700 14px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(year, x, ground - 61);
  }

  function limitSign(ctx, x, ground, limit, broken) {
    ctx.fillStyle = "#5b4a32";
    ctx.fillRect(x - 2, ground - 40, 4, 48);
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = broken ? "#9f3434" : "#c0392b";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x, ground - 56, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#0b221c";
    ctx.font = "800 13px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(String(limit), x, ground - 55);
  }

  // The checkpoint arch with a milestone flag: gold once the milestone is earned.
  function gate(ctx, x, ground, m) {
    ctx.fillStyle = "#0e3a2f";
    ctx.fillRect(x - 60, ground - 84, 8, 92);
    ctx.fillRect(x + 52, ground - 84, 8, 92);
    ctx.fillStyle = "#78faae";
    roundRect(ctx, x - 66, ground - 104, 132, 28, 8);
    ctx.fill();
    ctx.fillStyle = "#0e3a2f";
    ctx.font = "800 15px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(m && m.right ? "✓" : "? ? ?", x, ground - 90);
    ctx.fillRect(x + 54, ground - 140, 3, 38); // flag pole
    ctx.fillStyle = m && m.right ? "#e0b100" : "#ffffff";
    ctx.beginPath(); ctx.moveTo(x + 57, ground - 140); ctx.lineTo(x + 82, ground - 132); ctx.lineTo(x + 57, ground - 124); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#0e3a2f"; ctx.lineWidth = 1.5; ctx.stroke();
  }

  function roundRect(ctx, x, y, w, hgt, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + hgt, r);
    ctx.arcTo(x + w, y + hgt, x, y + hgt, r);
    ctx.arcTo(x, y + hgt, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wheel(ctx, x, y, r, angle, spokes) {
    ctx.fillStyle = "#1d1f1e";
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = spokes ? "#f3efe6" : "#9aa5a0";
    ctx.beginPath(); ctx.arc(x, y, r * (spokes ? 0.78 : 0.5), 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#1d1f1e";
    ctx.lineWidth = spokes ? 1.2 : 2;
    const n = spokes ? 8 : 4;
    for (let i = 0; i < n; i += 1) {
      const a = angle + (i * Math.PI * 2) / n;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75); ctx.stroke();
    }
  }

  function rider(ctx, x, y, lean) {
    ctx.strokeStyle = "#0b221c";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + lean, y - 26); ctx.stroke();
    ctx.fillStyle = "#e8c39e";
    ctx.beginPath(); ctx.arc(x + lean + 2, y - 34, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#3b3b3b";
    ctx.beginPath(); ctx.arc(x + lean + 2, y - 37, 7, Math.PI, 0); ctx.fill();
  }

  // Simple shapes per era. (cx, base) is the point on the road under the middle of the vehicle.
  function vehicle(ctx, v, cx, base, angle, scale) {
    ctx.save();
    ctx.translate(cx, base);
    ctx.scale(scale, scale);
    ctx.fillStyle = "rgba(0,0,0,0.18)"; // shadow
    ctx.beginPath(); ctx.ellipse(0, 1, 62, 5, 0, 0, Math.PI * 2); ctx.fill();
    const c = v.color;
    if (v.kind === "bicycle") {
      ctx.strokeStyle = c; ctx.lineWidth = 3;
      wheel(ctx, -24, -15, 15, angle, true); wheel(ctx, 24, -15, 15, angle, true);
      ctx.strokeStyle = c; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(-24, -15); ctx.lineTo(-4, -15); ctx.lineTo(12, -38); ctx.lineTo(-10, -38); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-4, -15); ctx.lineTo(-12, -42); ctx.moveTo(12, -38); ctx.lineTo(24, -15); ctx.moveTo(12, -38); ctx.lineTo(16, -48); ctx.stroke();
      rider(ctx, -12, -44, 10);
    } else if (v.kind === "motorcycle") {
      wheel(ctx, -28, -15, 15, angle, true); wheel(ctx, 28, -15, 15, angle, true);
      ctx.fillStyle = c; roundRect(ctx, -22, -40, 46, 14, 6); ctx.fill();
      ctx.fillStyle = "#555"; roundRect(ctx, -10, -28, 22, 14, 3); ctx.fill();
      ctx.strokeStyle = c; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-28, -15); ctx.lineTo(-10, -28); ctx.moveTo(28, -15); ctx.lineTo(20, -44); ctx.lineTo(26, -52); ctx.stroke();
      rider(ctx, -8, -42, 12);
    } else if (v.kind === "veteran") {
      wheel(ctx, -34, -17, 17, angle, true); wheel(ctx, 36, -17, 17, angle, true);
      ctx.fillStyle = c; roundRect(ctx, -48, -46, 92, 22, 4); ctx.fill();
      ctx.fillStyle = "#c9a227"; ctx.fillRect(38, -58, 10, 30);              // brass radiator
      ctx.fillStyle = "#3a2a1a"; roundRect(ctx, -44, -66, 26, 22, 4); ctx.fill(); // seat back
      ctx.strokeStyle = "#222"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(14, -46); ctx.lineTo(4, -64); ctx.stroke();
      rider(ctx, -20, -46, 6);
    } else {
      const shapes = {
        twenties: { body: [-58, -42, 116, 26], cabin: [[-30, -42], [-28, -76], [28, -76], [30, -42]], r: 15, wx: 38, spokes: true, round: 3 },
        thirties: { body: [-60, -38, 120, 24], cabin: [[-40, -38], [-24, -66], [18, -66], [38, -38]], r: 14, wx: 38, spokes: true, round: 10 },
        fifties: { body: [-62, -38, 124, 24], cabin: [[-34, -38], [-24, -62], [22, -62], [38, -38]], r: 13, wx: 40, round: 12 },
        sixties: { body: [-62, -36, 124, 22], cabin: [[-36, -36], [-28, -58], [26, -58], [36, -36]], r: 13, wx: 40, round: 6 },
        eighties: { body: [-56, -36, 112, 22], cabin: [[-52, -36], [-50, -60], [18, -60], [40, -36]], r: 13, wx: 36, round: 4 },
        nineties: { body: [-62, -36, 124, 22], cabin: [[-52, -36], [-34, -60], [20, -60], [44, -36]], r: 14, wx: 40, round: 12 },
        ev: { body: [-64, -44, 128, 28], cabin: [[-56, -44], [-44, -70], [24, -70], [48, -44]], r: 16, wx: 40, round: 12 },
      };
      const s = shapes[v.kind] || shapes.fifties;
      ctx.fillStyle = c;
      ctx.beginPath(); s.cabin.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(210,235,245,0.9)";  // windows
      const [a, b, c2, d] = s.cabin;
      ctx.beginPath();
      ctx.moveTo(a[0] + 6, a[1] - 3); ctx.lineTo(b[0] + 4, b[1] + 5); ctx.lineTo(-2, c2[1] + 5); ctx.lineTo(-2, a[1] - 3); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(3, a[1] - 3); ctx.lineTo(3, c2[1] + 5); ctx.lineTo(c2[0] - 2, c2[1] + 5); ctx.lineTo(d[0] - 7, d[1] - 3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c;
      roundRect(ctx, s.body[0], s.body[1], s.body[2], s.body[3], s.round); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fillRect(s.body[0] + 6, s.body[1] + 3, s.body[2] - 12, 2); // shine
      ctx.fillStyle = "rgba(0,0,0,0.18)"; ctx.fillRect(s.body[0] + 4, s.body[1] + s.body[3] - 6, s.body[2] - 8, 3);
      ctx.fillStyle = v.kind === "ev" ? "#78faae" : "#fff3b0";                 // headlight or light strip
      if (v.kind === "ev") ctx.fillRect(s.body[0] + s.body[2] - 16, s.body[1] + 4, 14, 3);
      else { ctx.beginPath(); ctx.arc(s.body[0] + s.body[2] - 5, s.body[1] + 8, 4, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = D.brake ? "#ff4d3d" : "#c0392b"; ctx.fillRect(s.body[0], s.body[1] + 5, D.brake ? 5 : 4, 6);  // tail light, brighter when braking
      wheel(ctx, -s.wx, -s.r, s.r, angle, s.spokes); wheel(ctx, s.wx, -s.r, s.r, angle, s.spokes);
    }
    ctx.restore();
  }
})();
