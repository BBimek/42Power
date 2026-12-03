// "Drive through time": a side-scrolling drive through Škoda history with a quiz gate at the end of each era.
// Content: config/game/history.json (served by GET /api/history). Vehicles are simple shapes drawn here, no brand artwork.
// Uses the small API that journey.js exposes (window.LeaderHub) and the helpers play.js shares (L.fx).
(() => {
  "use strict";
  const L = window.LeaderHub;
  if (!L) return;
  const { S, h, t, tx, api, show, VIEWS } = L;

  L.addText({
    en: {
      driveTitle: "Drive through time", driveLead: "130 years of Škoda history on one road: start on a bicycle, answer a question at the end of each era and finish in an electric car.",
      driveStart: "Start driving", driveRead: "Just read the timeline", driveHowTitle: "How to play",
      driveHow1: "Hold → (or Gas) to drive and ← (or Brake) to slow down.",
      driveHow2: "Signs on the road tell the story. Slow down in yellow safety zones: +20 points.",
      driveHow3: "At the end of each era, answer one question: +100 points and the next vehicle.",
      driveDevice: "Best on a computer with a keyboard. On a phone, use the two pedal buttons.",
      gas: "Gas", brake: "Brake", speed: "Speed", points: "Points", eraLabel: "Era", vehicle: "Vehicle",
      zoneSafe: "Safe driving in the zone +20", zoneFast: "Too fast in a safety zone", limit: "Safety zone",
      newVehicle: "New vehicle", gateTitle: "Era checkpoint", nextEra: "Next era", seeResults: "See results",
      rightAnswer: "Right! +100", wrongAnswer: "Not quite", forLeaders: "For leaders", readMore: "Read more",
      onTheRoad: "Seen on the road", driveDone: "You made it to today!", timeline: "Timeline",
      yourAnswer: "Your answer", answers: "Right answers", sources: "More about Škoda history",
      driveAgain: "Drive again", time: "Time", canvasLabel: "A road with your vehicle, signs and safety zones.",
      driveBack: "Back to games", soberNote: "A sober stage: no points race here, just the facts.",
    },
    cs: {
      driveTitle: "Jízda časem", driveLead: "130 let historie Škody na jedné silnici: začnete na kole, na konci každé éry odpovíte na otázku a dojedete v elektromobilu.",
      driveStart: "Vyjet", driveRead: "Jen si přečíst časovou osu", driveHowTitle: "Jak hrát",
      driveHow1: "Držte → (nebo Plyn) pro jízdu a ← (nebo Brzda) pro zpomalení.",
      driveHow2: "Cedule u silnice vyprávějí příběh. Ve žlutých bezpečnostních zónách zpomalte: +20 bodů.",
      driveHow3: "Na konci každé éry odpovězte na otázku: +100 bodů a další vůz.",
      driveDevice: "Nejlépe na počítači s klávesnicí. Na telefonu použijte dvě tlačítka pedálů.",
      gas: "Plyn", brake: "Brzda", speed: "Rychlost", points: "Body", eraLabel: "Éra", vehicle: "Vůz",
      zoneSafe: "Bezpečná jízda v zóně +20", zoneFast: "Příliš rychle v bezpečnostní zóně", limit: "Bezpečnostní zóna",
      newVehicle: "Nový vůz", gateTitle: "Kontrola éry", nextEra: "Další éra", seeResults: "Výsledky",
      rightAnswer: "Správně! +100", wrongAnswer: "Tak docela ne", forLeaders: "Pro lídry", readMore: "Více informací",
      onTheRoad: "Viděno cestou", driveDone: "Dojeli jste až do současnosti!", timeline: "Časová osa",
      yourAnswer: "Vaše odpověď", answers: "Správné odpovědi", sources: "Více o historii Škody",
      driveAgain: "Jet znovu", time: "Čas", canvasLabel: "Silnice s vaším vozem, cedulemi a bezpečnostními zónami.",
      driveBack: "Zpět ke hrám", soberNote: "Klidná etapa: žádný závod o body, jen fakta.",
    },
  });

  const ERA_LENGTH = 3600;               // world pixels per era
  const ZONE = [0.42, 0.56];             // safety zone, as a share of the era
  const ZONE_LIMIT = 0.6;                // share of the vehicle's top speed allowed in the zone
  const ZONE_GRACE = 0.08;               // small tolerance above the limit, so a short overshoot is forgiven
  const zoneLimitKmh = (e) => Math.round((e.vehicle.top_kmh * ZONE_LIMIT) / 5) * 5;
  const COMBUSTION = new Set(["motorcycle", "veteran", "twenties", "thirties", "fifties", "sixties", "eighties", "nineties"]);
  const SKIES = {
    sepia: { top: "#e7d3a8", bottom: "#f7eedb", far: "#cbb68b", near: "#b49d70", road: "#a88f62", grass: "#c2ab79", factory: "#9c8459" },
    classic: { top: "#cfe3ef", bottom: "#f2f7f3", far: "#a6c9ae", near: "#7fae8f", road: "#5b5f5d", grass: "#86b493", factory: "#8a9a92" },
    war: { top: "#868a88", bottom: "#c4c6c3", far: "#767b78", near: "#626764", road: "#4d504e", grass: "#6e736f", factory: "#5a5e5b" },
    modern: { top: "#a9d4f5", bottom: "#eef7fb", far: "#8ec7a1", near: "#5ea377", road: "#4a4e4c", grass: "#6fb185", factory: "#9fb1aa" },
    electric: { top: "#134e3d", bottom: "#b7dcce", far: "#27876f", near: "#006149", road: "#2f3432", grass: "#1f7a5f", factory: "#0e3a2f" },
  };

  const D = { data: null, phase: "start", era: 0, x: 0, v: 0, gas: false, brake: false, score: 0, answers: [], seen: new Set(),
    zone: { broken: false, done: false }, time: 0, last: 0, raf: 0, ctx: null, canvas: null, w: 0, h: 0, puffs: [], banner: null, hudAt: 0 };
  const reduced = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const bestKey = () => `leaderhub.drive.${(S.session && S.session.user) || "guest"}`;
  const readBest = () => { try { return JSON.parse(window.localStorage.getItem(bestKey())) || null; } catch { return null; } };
  const yearText = (year) => (typeof year === "string" ? year : tx(year));
  const era = () => D.data.eras[D.era];
  const vmax = (e = era()) => 260 + 2.2 * e.vehicle.top_kmh;
  const starsFor = (right, total) => { const share = total ? right / total : 0; return share >= 0.9 ? 3 : share >= 0.7 ? 2 : share >= 0.5 ? 1 : 0; };
  const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const active = () => location.hash.startsWith("#/drive");
  L.driveBest = readBest;

  async function load() {
    if (!D.data) D.data = await api("GET", "/api/history");
    return D.data;
  }

  VIEWS.drive = async () => {
    stopLoop();
    if (!D.data) show(h("div", { class: "state-panel" }, h("div", { class: "spinner", "aria-hidden": "true" })));
    try { await load(); } catch (err) { return show(h("div", { class: "state-panel", role: "alert" }, h("strong", null, err.message))); }
    renderStart();
  };

  // ------------------------------------------------------------------ start screen
  function renderStart() {
    D.phase = "start";
    const best = readBest();
    const bikes = D.data.eras.map((e) => h("span", { class: "drive-chip" }, e.years));
    show(h("div", { class: "week-page" }, h("section", { class: "card drive-start" },
      h("p", { class: "eyebrow" }, "🚲 → 🚗 → ⚡ ", t("driveTitle")),
      h("h1", null, tx(D.data.title)),
      h("p", { class: "lead" }, tx(D.data.intro)),
      h("div", { class: "drive-chips", "aria-hidden": "true" }, bikes),
      h("h2", { class: "card-title" }, t("driveHowTitle")),
      h("ul", { class: "drive-how" }, h("li", null, t("driveHow1")), h("li", null, t("driveHow2")), h("li", null, t("driveHow3"))),
      h("p", { class: "muted small-print" }, "💻 ", t("driveDevice")),
      best ? h("p", null, `${t("speedBest")}: `, h("strong", null, `${best.score}`), " · ", "★".repeat(best.stars), "☆".repeat(3 - best.stars)) : null,
      h("div", { class: "btn-row" },
        h("button", { class: "btn", type: "button", onclick: startRun }, "▶ ", t("driveStart")),
        h("button", { class: "btn btn-secondary", type: "button", onclick: () => renderTimeline(false) }, "📜 ", t("driveRead")),
        h("a", { class: "btn btn-secondary", href: "#/play" }, t("driveBack"))))));
  }

  // ------------------------------------------------------------------ the drive
  function startRun() {
    Object.assign(D, { era: 0, x: 0, v: 0, gas: false, brake: false, score: 0, answers: [], seen: new Set(), time: 0, puffs: [], banner: null });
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
        h("span", null, h("small", null, t("points")), h("b", { id: "driveScore" }, String(D.score)))));
    const progress = h("div", { class: "drive-progress", "aria-hidden": "true" }, h("span", { id: "driveProgress" }));
    const log = h("ol", { class: "drive-log", id: "driveLog", "aria-live": "polite" },
      e.facts.filter((_, i) => D.seen.has(`${e.id}:${i}`)).map(factItem).reverse());
    show(h("div", { class: `drive-page ${e.sober ? "sober" : ""}` },
      h("div", { class: "drive-top" }, h("a", { href: "#/play", class: "link-btn" }, "← ", t("driveBack")), progress),
      hud,
      h("div", { class: "drive-stage" }, canvas, h("div", { class: "drive-caption", id: "driveCaption", "aria-hidden": "true" }),
        h("div", { class: "drive-banner", id: "driveBanner", role: "status" })),
      h("div", { class: "drive-panel", id: "drivePanel" },
        h("div", { class: "pedals" }, pedal("brake", t("brake"), "◀"), pedal("gas", t("gas"), "▶")),
        e.sober ? h("p", { class: "muted small-print" }, "🕯 ", t("soberNote")) : h("p", { class: "muted small-print drive-hint" }, t("driveHow2"))),
      h("section", { class: "drive-facts" }, h("h2", { class: "card-title" }, "📜 ", t("onTheRoad")), log)));
    window.scrollTo(0, 0);
    setupCanvas(canvas);
    if (D.banner) showBanner(D.banner);
    startLoop();
  }

  function factItem(fact) {
    return h("li", null, h("span", { class: "fact-year" }, yearText(fact.year)), h("span", null, tx(fact.text)));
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
    const tick = (now) => {
      if (!active() || !D.canvas || !D.canvas.isConnected || D.phase !== "drive") { D.raf = 0; return; }
      const dt = Math.min(0.05, (now - D.last) / 1000);
      D.last = now;
      step(dt);
      draw();
      D.raf = requestAnimationFrame(tick);
    };
    D.raf = requestAnimationFrame(tick);
  }
  function stopLoop() { if (D.raf) cancelAnimationFrame(D.raf); D.raf = 0; }

  function step(dt) {
    const e = era();
    const top = vmax(e);
    if (D.gas && !D.brake) D.v = Math.min(top, D.v + top * 0.9 * dt);
    else if (D.brake) D.v = Math.max(0, D.v - top * 1.8 * dt);
    else D.v = Math.max(0, D.v - top * 0.25 * dt);
    D.x += D.v * dt;
    D.time += dt;

    // Signs: each fact is read out once as you pass it.
    e.facts.forEach((fact, i) => {
      const key = `${e.id}:${i}`;
      if (!D.seen.has(key) && D.x >= factPos(e, i)) {
        D.seen.add(key);
        const log = document.getElementById("driveLog");
        if (log) log.prepend(factItem(fact));
        const caption = document.getElementById("driveCaption"); // the latest fact, readable while driving
        if (caption) { caption.replaceChildren(factItem(fact).firstChild, h("span", null, tx(fact.text))); caption.classList.add("show"); }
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
    if (D.x >= ERA_LENGTH) { D.x = ERA_LENGTH; D.v = 0; D.gas = D.brake = false; openGate(); }
  }
  const now = () => performance.now();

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

  // ------------------------------------------------------------------ gate: one question per era
  function openGate() {
    D.phase = "gate";
    draw();
    const e = era();
    const panel = document.getElementById("drivePanel");
    if (!panel) return;
    const q = e.question;
    panel.replaceChildren(h("div", { class: "gate-card" },
      h("p", { class: "eyebrow" }, "🚧 ", t("gateTitle"), " · ", e.years),
      h("h2", null, tx(q.text)),
      h("div", { class: "options" }, q.options.map((option, i) => h("button", { class: "option", type: "button", onclick: () => answerGate(i) }, tx(option))))));
    panel.querySelector(".option").focus({ preventScroll: true });
    panel.scrollIntoView({ block: "nearest", behavior: reduced() ? "auto" : "smooth" });
  }

  function answerGate(choice) {
    const e = era();
    const q = e.question;
    const right = choice === q.correct;
    if (right) D.score += 100;
    D.answers[D.era] = { choice, right };
    D.phase = "answer";
    const last = D.era + 1 >= D.data.eras.length;
    const panel = document.getElementById("drivePanel");
    const card = h("div", { class: `gate-card answered ${right ? "good" : "bad"}` },
      h("p", { class: "eyebrow" }, "🚧 ", t("gateTitle"), " · ", e.years),
      h("h2", null, tx(q.text)),
      h("div", { class: "options" }, q.options.map((option, i) => h("button", {
        class: `option ${i === q.correct ? "correct" : i === choice ? "wrong" : ""}`, type: "button", disabled: true }, tx(option)))),
      h("p", { class: "gate-verdict", role: "status" }, right ? `✅ ${t("rightAnswer")}` : `💡 ${t("wrongAnswer")}`),
      h("p", null, tx(q.explanation)),
      h("div", { class: "lesson" }, h("strong", null, "🧭 ", t("forLeaders"), ": "), tx(e.lesson)),
      linkList(e.links),
      h("div", { class: "btn-row" }, h("button", { class: "btn", type: "button", onclick: last ? finish : nextEra },
        last ? t("seeResults") : `${t("nextEra")} →`)));
    panel.replaceChildren(card);
    updateHud(vmax(e), e);
    card.querySelector(".btn").focus({ preventScroll: true });
    if (right && !e.sober && !reduced() && L.fx) L.fx.confetti(card);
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

  // ------------------------------------------------------------------ results and timeline
  function finish() {
    stopLoop();
    const right = D.answers.filter((a) => a && a.right).length;
    const total = D.data.eras.length;
    const stars = starsFor(right, total);
    const best = readBest();
    const isBest = !best || D.score > best.score;
    if (isBest) { try { window.localStorage.setItem(bestKey(), JSON.stringify({ score: D.score, stars })); } catch { /* storage blocked */ } }
    renderTimeline(true, { right, total, stars, isBest });
  }

  function renderTimeline(played, result) {
    D.phase = "end";
    const head = played
      ? h("section", { class: "card speed-card recap passed" },
        h("p", { class: "eyebrow" }, "🏁 ", t("driveTitle")),
        h("h1", null, t("driveDone")),
        h("p", { class: "recap-stars", "aria-label": `${result.stars}/3` }, "★".repeat(result.stars), h("span", { class: "star-off" }, "☆".repeat(3 - result.stars))),
        h("div", { class: "splash-stats" },
          h("div", null, h("strong", null, String(D.score)), h("span", null, result.isBest ? `🏆 ${t("newBest")}` : t("points"))),
          h("div", null, h("strong", null, `${result.right}/${result.total}`), h("span", null, t("answers"))),
          h("div", null, h("strong", null, fmtTime(D.time)), h("span", null, t("time")))),
        h("div", { class: "btn-row" },
          h("button", { class: "btn", type: "button", onclick: startRun }, "↺ ", t("driveAgain")),
          h("a", { class: "btn btn-secondary", href: "#/play" }, t("driveBack"))))
      : h("section", { class: "card drive-start" },
        h("p", { class: "eyebrow" }, "📜 ", t("timeline")),
        h("h1", null, tx(D.data.title)),
        h("div", { class: "btn-row" }, h("button", { class: "btn", type: "button", onclick: startRun }, "▶ ", t("driveStart")),
          h("a", { class: "btn btn-secondary", href: "#/play" }, t("driveBack"))));
    const eras = D.data.eras.map((e, i) => {
      const answer = played ? D.answers[i] : null;
      return h("li", { class: `timeline-era ${e.sober ? "sober" : ""}` },
        h("div", { class: "timeline-years" }, e.years),
        h("div", { class: "timeline-body" },
          h("h3", null, tx(e.title), " ", h("span", { class: "muted" }, `· ${tx(e.vehicle.name)}`),
            answer ? h("span", { class: `status-chip ${answer.right ? "status-met" : "status-not_met"}` }, answer.right ? "✓" : "✗") : null),
          h("ul", { class: "timeline-facts" }, e.facts.map((fact) => h("li", null, h("strong", null, yearText(fact.year)), " – ", tx(fact.text)))),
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
    const carX = W * 0.28;
    const cam = D.x - carX;
    const still = reduced();

    const sky = ctx.createLinearGradient(0, 0, 0, ground);
    sky.addColorStop(0, pal.top);
    sky.addColorStop(1, pal.bottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
    if (e.sky === "electric") { ctx.fillStyle = "rgba(120,250,174,0.9)"; ctx.beginPath(); ctx.arc(W * 0.82, 52, 18, 0, Math.PI * 2); ctx.fill(); }
    else if (e.sky !== "war") { ctx.fillStyle = "rgba(255,244,200,0.9)"; ctx.beginPath(); ctx.arc(W * 0.82, 50, 20, 0, Math.PI * 2); ctx.fill(); }

    hills(ctx, W, ground, still ? 0 : cam * 0.15, pal.far, 46, 0.006);
    factories(ctx, W, ground, still ? 0 : cam * 0.4, pal.factory, e);
    hills(ctx, W, ground, still ? 0 : cam * 0.3, pal.near, 26, 0.011);

    ctx.fillStyle = pal.grass;
    ctx.fillRect(0, ground, W, H - ground);
    ctx.fillStyle = pal.road;
    ctx.fillRect(0, ground + 8, W, 34);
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

    // fact signs
    e.facts.forEach((fact, i) => {
      const sx = factPos(e, i) - cam;
      if (sx > -90 && sx < W + 90) sign(ctx, sx, ground, yearText(fact.year), D.seen.has(`${e.id}:${i}`));
    });
    // the gate at the end of the era
    const gx = ERA_LENGTH - cam + 40;
    if (gx < W + 80) gate(ctx, gx, ground, H);

    // puffs
    D.puffs.forEach((p) => {
      ctx.fillStyle = `rgba(160,160,160,${p.life * 0.5})`;
      ctx.beginPath(); ctx.arc(p.x - cam, ground + 14 + p.y, 6 + (1 - p.life) * 8, 0, Math.PI * 2); ctx.fill();
    });

    const scale = W < 600 ? 0.8 : 1;
    vehicle(ctx, e.vehicle, carX, ground + 26, D.x / 14, scale);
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

  function gate(ctx, x, ground) {
    ctx.fillStyle = "#0e3a2f";
    ctx.fillRect(x - 60, ground - 84, 8, 92);
    ctx.fillRect(x + 52, ground - 84, 8, 92);
    ctx.fillStyle = "#78faae";
    roundRect(ctx, x - 66, ground - 104, 132, 28, 8);
    ctx.fill();
    ctx.fillStyle = "#0e3a2f";
    ctx.font = "800 15px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("? ? ?", x, ground - 90);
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
      ctx.fillStyle = "rgba(0,0,0,0.18)"; ctx.fillRect(s.body[0] + 4, s.body[1] + s.body[3] - 6, s.body[2] - 8, 3);
      ctx.fillStyle = v.kind === "ev" ? "#78faae" : "#fff3b0";                 // headlight or light strip
      if (v.kind === "ev") ctx.fillRect(s.body[0] + s.body[2] - 16, s.body[1] + 4, 14, 3);
      else { ctx.beginPath(); ctx.arc(s.body[0] + s.body[2] - 5, s.body[1] + 8, 4, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = "#c0392b"; ctx.fillRect(s.body[0], s.body[1] + 5, 4, 6);  // tail light
      wheel(ctx, -s.wx, -s.r, s.r, angle, s.spokes); wheel(ctx, s.wx, -s.r, s.r, angle, s.spokes);
    }
    ctx.restore();
  }
})();
