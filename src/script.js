// CarAutomotive — Manager Simulator: engine
//
// Files
//   index.html  — three screens: start, mission, result
//   style.css   — minimal styling
//   data.js     — people, contacts, missions (all game content)
//   script.js   — this file: i18n, state, timer, dialogue, phone, screens
//
// Engine parts
//   1. UI strings (EN / CS) and text helpers
//   2. State
//   3. Universal timer: Timer.start(seconds, onExpire)
//   4. Effects: reputation, log, contacts
//   5. Renderers: "multi" mission, "steps" mission, dialogue, phone
//   6. Screens and events

"use strict";

const $ = (id) => document.getElementById(id);

/* ------------------------------------------------------------------ */
/* 1. UI strings                                                       */
/* ------------------------------------------------------------------ */

const UI = {
    en: {
        startTitle: "Your career starts today.",
        startIntro: "CarAutomotive a. s. has hired you as the new Production Workshop Manager. Your first week starts on Monday. Every decision affects your reputation.",
        chooseLang: "Language",
        enterName: "Your name",
        namePlaceholder: "Enter your name…",
        nameError: "Please enter your name first.",
        rulesTitle: "How to play",
        rules: [
            "10 missions, Monday to Friday. Each decision has a time limit.",
            "If time runs out, the last option is chosen automatically.",
            "Use your phone. The right person makes a problem much easier; the wrong one costs you minutes.",
            "You gain new contacts through your choices. Being kind to people pays off.",
            "Your reputation starts at 50/100. Keep it high."
        ],
        startButton: "Start your first week →",
        statTime: "Time",
        statDeadline: "Deadline",
        statLeft: "Time left",
        statRep: "Reputation",
        timeToDecide: "Time to decide",
        logTitle: "Activity log",
        logEmpty: "No decisions yet.",
        contactsTitle: "Phone contacts",
        mission: "Mission {n}",
        manager: "Manager",
        minLeft: "{n} min",
        minLate: "{n} min late",
        auto: " (automatic choice: time expired)",
        repDelta: "{n} reputation",
        next: "Next ›",
        continue: "Continue →",
        skip: "Skip conversation",
        you: "You",
        calling: "Calling {name}…",
        phoneTitle: "Phone: who will you call?",
        phoneHint: "A call takes a few minutes. The timer pauses while you talk.",
        called: "called",
        callNoHelp: "Called {name}, who couldn't help (+2 min).",
        newContact: "New contact: {name} ({role}).",
        projected: "Projected arrival",
        chooseAll: "Choose one option in every row.",
        tiredNote: "You are tired today, so you only get 20 seconds per decision.",
        completed: "Mission {n} · completed",
        resultGood: "Well done, manager!",
        resultBad: "That could have gone better…",
        resTime: "Time",
        resStatus: "Status",
        resRepChange: "Reputation change",
        resRep: "Reputation",
        resContacts: "Contacts",
        resWarnings: "Official warnings",
        resHelpers: "People who helped you",
        noContacts: "None",
        nobody: "Nobody",
        yourDecisions: "Your decisions",
        missionResults: "Mission results",
        nextMission: "Continue to mission {n} →",
        toFinal: "See final evaluation →",
        restart: "Restart game",
        finalEyebrow: "End of week one · final evaluation",
        days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
        daysShort: ["Mon", "Tue", "Wed", "Thu", "Fri"]
    },
    cs: {
        startTitle: "Vaše kariéra začíná dnes.",
        startIntro: "Společnost CarAutomotive a. s. vás přijala jako nového vedoucího výrobní dílny. Váš první týden začíná v pondělí. Každé rozhodnutí ovlivní vaši reputaci.",
        chooseLang: "Jazyk",
        enterName: "Vaše jméno",
        namePlaceholder: "Zadejte své jméno…",
        nameError: "Nejprve zadejte své jméno.",
        rulesTitle: "Jak hrát",
        rules: [
            "10 misí, od pondělí do pátku. Každé rozhodnutí má časový limit.",
            "Když čas vyprší, automaticky se vybere poslední možnost.",
            "Používejte telefon. Správný člověk problém hodně usnadní, špatný vás stojí minuty.",
            "Nové kontakty získáváte svými rozhodnutími. Laskavost k lidem se vyplácí.",
            "Vaše reputace začíná na 50/100. Udržujte ji vysoko."
        ],
        startButton: "Začít první týden →",
        statTime: "Čas",
        statDeadline: "Termín",
        statLeft: "Zbývá",
        statRep: "Reputace",
        timeToDecide: "Čas na rozhodnutí",
        logTitle: "Záznam činností",
        logEmpty: "Zatím žádná rozhodnutí.",
        contactsTitle: "Kontakty v telefonu",
        mission: "Mise {n}",
        manager: "Vedoucí",
        minLeft: "{n} min",
        minLate: "zpoždění {n} min",
        auto: " (automatická volba: čas vypršel)",
        repDelta: "{n} reputace",
        next: "Dál ›",
        continue: "Pokračovat →",
        skip: "Přeskočit rozhovor",
        you: "Vy",
        calling: "Voláte: {name}…",
        phoneTitle: "Telefon: komu zavoláte?",
        phoneHint: "Hovor trvá pár minut. Během hovoru se časovač zastaví.",
        called: "voláno",
        callNoHelp: "Volali jste: {name}, nemohl(a) pomoct (+2 min).",
        newContact: "Nový kontakt: {name} ({role}).",
        projected: "Předpokládaný příjezd",
        chooseAll: "V každém řádku vyberte jednu možnost.",
        tiredNote: "Dnes jste unavení, proto máte na každé rozhodnutí jen 20 sekund.",
        completed: "Mise {n} · dokončena",
        resultGood: "Výborně, vedoucí!",
        resultBad: "Mohlo to dopadnout lépe…",
        resTime: "Čas",
        resStatus: "Stav",
        resRepChange: "Změna reputace",
        resRep: "Reputace",
        resContacts: "Kontakty",
        resWarnings: "Oficiální napomenutí",
        resHelpers: "Kdo vám pomohl",
        noContacts: "Žádné",
        nobody: "Nikdo",
        yourDecisions: "Vaše rozhodnutí",
        missionResults: "Výsledky misí",
        nextMission: "Pokračovat na misi {n} →",
        toFinal: "Zobrazit závěrečné hodnocení →",
        restart: "Začít znovu",
        finalEyebrow: "Konec prvního týdne · závěrečné hodnocení",
        days: ["Pondělí", "Úterý", "Středa", "Čtvrtek", "Pátek"],
        daysShort: ["Po", "Út", "St", "Čt", "Pá"]
    }
};

let lang = navigator.language && navigator.language.startsWith("cs") ? "cs" : "en";

function t(key, vars = {}) {
    let s = UI[lang][key] ?? UI.en[key] ?? key;
    for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v);
    return s;
}

// Content text: string, {en, cs}, or a function of state returning either.
// "{name}" is replaced with the player's name.
function tr(value) {
    if (value == null) return "";
    if (typeof value === "function") return tr(value(state));
    const s = typeof value === "string" ? value : (value[lang] ?? value.en);
    return s.replaceAll("{name}", state.name || "");
}

const resolve = (v) => (typeof v === "function" ? v(state) : v);
const pad = (n) => String(n).padStart(2, "0");
const signed = (n) => (n > 0 ? `+${n}` : `${n}`);
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

function formatTime(total) {
    const h = Math.floor(total / 60);
    const m = total % 60;
    if (lang === "cs") return `${h}:${pad(m)}`;
    return `${h % 12 || 12}:${pad(m)} ${h >= 12 ? "PM" : "AM"}`;
}
const dayName = (d) => UI[lang].days[d - 1];
const dayShort = (d) => UI[lang].daysShort[d - 1];

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
}

/* ------------------------------------------------------------------ */
/* 2. State                                                            */
/* ------------------------------------------------------------------ */

const state = {};

function resetState(name) {
    Object.assign(state, {
        name,
        day: 1,
        time: MISSIONS[0].startTime,
        rep: 50,
        warnings: 0,
        contacts: [...START_CONTACTS],
        helpers: [],      // contacts who actually helped
        flags: {},        // decisions later missions react to
        called: {},       // step key -> contacts already called there
        seen: {},         // step key -> dialogue already shown
        log: [],
        results: [],
        missionIndex: 0,
        missionRepStart: 50
    });
}

/* ------------------------------------------------------------------ */
/* 3. Universal timer                                                  */
/* ------------------------------------------------------------------ */

const Timer = {
    handle: null,

    start(seconds, onExpire) {
        this.stop();
        const box = $("timer");
        box.classList.remove("hidden", "danger");
        const endsAt = Date.now() + seconds * 1000;
        const warnAt = Math.min(10, seconds * 0.2);

        const tick = () => {
            const remaining = Math.max(0, (endsAt - Date.now()) / 1000);
            $("timer-count").textContent = Math.ceil(remaining);
            $("timer-bar").style.width = `${(remaining / seconds) * 100}%`;
            box.classList.toggle("danger", remaining <= warnAt);
            if (remaining <= 0) {
                this.stop();
                onExpire();
            }
        };
        tick();
        this.handle = setInterval(tick, 100);
    },

    stop() {
        clearInterval(this.handle);
        this.handle = null;
    },

    hide() {
        this.stop();
        $("timer").classList.add("hidden");
    }
};

/* ------------------------------------------------------------------ */
/* 4. Effects                                                          */
/* ------------------------------------------------------------------ */

const currentMission = () => MISSIONS[state.missionIndex];
const repClass = (r) => (r >= 60 ? "good" : r >= 40 ? "warn" : "bad");
const personName = (id) => tr(PEOPLE[id].name);

function renderStats() {
    const deadline = currentMission().deadline;
    const diff = deadline - state.time;
    $("stat-time").textContent = `${dayShort(state.day)} ${formatTime(state.time)}`;
    $("stat-deadline").textContent = formatTime(deadline);
    $("stat-left").textContent = diff >= 0 ? t("minLeft", { n: diff }) : t("minLate", { n: -diff });
    $("stat-left").className = diff >= 0 ? "" : "bad";
    $("stat-rep").textContent = `${state.rep}/100`;
    $("stat-rep").className = repClass(state.rep);
}

function renderLog() {
    const list = $("log-list");
    list.replaceChildren();
    if (!state.log.length) {
        list.append(el("li", "", t("logEmpty")));
        return;
    }
    state.log.forEach((line) => list.append(el("li", "", line)));
}

function renderContacts() {
    const list = $("contacts-list");
    list.replaceChildren();
    state.contacts.forEach((id) => {
        const li = el("li");
        li.append(el("strong", "", personName(id)), document.createTextNode(` · ${tr(PEOPLE[id].role)}`));
        list.append(li);
    });
    $("contacts-count").textContent = state.contacts.length;
}

function changeRep(amount) {
    state.rep = clamp(state.rep + amount, 0, 100);
    renderStats();
}

function addLog(line) {
    state.log.push(line);
    renderLog();
}

function addContacts(ids, announce = true) {
    [].concat(ids).forEach((id) => {
        if (state.contacts.includes(id)) return;
        state.contacts.push(id);
        if (announce) {
            const p = PEOPLE[id];
            addLog(p.met ? tr(p.met) : t("newContact", { name: tr(p.name), role: tr(p.role) }));
        }
    });
    renderContacts();
}

function applyOption(opt, auto) {
    state.time += opt.minutes || 0;
    let line = tr(opt.log || opt.text);
    if (opt.rep) {
        changeRep(opt.rep);
        line += ` (${t("repDelta", { n: signed(opt.rep) })})`;
    }
    if (auto) line += t("auto");
    addLog(line);
    if (opt.set) Object.assign(state.flags, opt.set);
    if (opt.contact) addContacts(opt.contact);
    renderStats();
}

/* ------------------------------------------------------------------ */
/* 5. Renderers                                                        */
/* ------------------------------------------------------------------ */

const body = () => $("mission-body");

function showScreen(id) {
    ["screen-start", "screen-game", "screen-result"].forEach((s) =>
        $(s).classList.toggle("hidden", s !== id));
    window.scrollTo(0, 0);
}

function startMission(index) {
    state.missionIndex = index;
    const m = currentMission();
    state.log = [];
    state.missionRepStart = state.rep;

    if (m.day !== state.day) {          // a new day: new clock, fresh energy
        state.day = m.day;
        state.time = m.startTime;
        state.flags.tired = false;
    } else {
        state.time = Math.max(state.time, m.startTime); // no time travel
    }

    showScreen("screen-game");
    $("mission-label").textContent =
        `${t("mission", { n: pad(index + 1) })} / ${MISSIONS.length} · ${dayName(state.day)} · ${tr(m.eyebrow)}`;
    $("player-label").textContent = `${t("manager")}: ${state.name}`;
    $("mission-title").textContent = tr(m.title);
    let intro = tr(m.intro);
    if (m.type === "steps" && state.flags.tired) intro += " " + t("tiredNote");
    $("mission-intro").textContent = intro;
    renderStats();
    renderLog();
    renderContacts();

    if (m.onStart) m.onStart(state);

    if (m.type === "multi") renderMulti(m);
    else renderStep(m, resolve(m.start));
}

/* Dialogue: lines appear one by one. Timer is paused. */
function renderDialogue(lines, onDone, header) {
    Timer.hide();
    const root = body();
    root.replaceChildren();
    if (header) root.append(el("p", "step-label", header));

    const list = lines.map((l) => resolve(l)).filter(Boolean);
    const chat = el("div", "dialogue");
    const controls = el("div", "dialogue-controls");
    const nextBtn = el("button", "btn primary");
    const skipBtn = el("button", "btn link", t("skip"));
    controls.append(nextBtn, skipBtn);
    root.append(chat, controls);

    let i = 0;
    const showLine = () => {
        const line = list[i++];
        const mine = line.who === "me";
        const bubble = el("div", mine ? "line me" : "line");
        bubble.append(
            el("span", "speaker", mine ? `${t("you")} (${state.name})` : personName(line.who)),
            el("p", "", tr(line.text))
        );
        chat.append(bubble);
        const last = i >= list.length;
        nextBtn.textContent = last ? t("continue") : t("next");
        skipBtn.classList.toggle("hidden", last);
        bubble.scrollIntoView({ block: "nearest", behavior: "smooth" });
    };
    const finish = () => {
        nextBtn.disabled = true;
        onDone();
    };
    nextBtn.addEventListener("click", () => (i < list.length ? showLine() : finish()));
    skipBtn.addEventListener("click", () => {
        while (i < list.length) showLine();
    });

    if (list.length) showLine();
    else onDone();
}

/* Mission type "multi": every choice on one screen, one timer */
function renderMulti(m) {
    const root = body();
    root.replaceChildren();
    const choices = {};
    let locked = false;

    m.groups.forEach((group) => {
        const row = el("div", "group");
        row.append(el("div", "group-label", tr(group.label)));
        const opts = el("div", "group-options");
        group.options.forEach((opt) => {
            const btn = el("button", "option", tr(opt.text));
            btn.type = "button";
            btn.addEventListener("click", () => {
                if (locked) return;
                choices[group.id] = opt;
                opts.querySelectorAll(".option").forEach((b) => b.classList.toggle("selected", b === btn));
                update();
            });
            opts.append(btn);
        });
        row.append(opts);
        root.append(row);
    });

    const summary = el("p", "summary");
    const submit = el("button", "btn primary", tr(m.submitLabel));
    root.append(summary, submit);

    function update() {
        const extra = Object.values(choices).reduce((sum, o) => sum + (o.minutes || 0), 0);
        const projected = state.time + extra;
        const complete = m.groups.every((g) => choices[g.id]);
        summary.textContent = `${t("projected")}: ${formatTime(projected)}` + (complete ? "" : ` · ${t("chooseAll")}`);
        summary.classList.toggle("late", projected > m.deadline);
        submit.disabled = !complete;
    }

    function finish(auto) {
        if (locked) return;
        locked = true;
        Timer.stop();
        root.querySelectorAll("button").forEach((b) => (b.disabled = true));
        m.groups.forEach((g) => {
            const picked = choices[g.id];
            applyOption(picked || g.options[g.options.length - 1], auto && !picked);
        });
        setTimeout(() => finishMission(m), 800);
    }

    submit.addEventListener("click", () => finish(false));
    update();
    Timer.start(resolve(m.timeLimit), () => finish(true));
}

/* Mission type "steps": dialogue → choices + phone → next step */
function renderStep(m, stepId) {
    const step = m.steps[stepId];
    const key = `${state.missionIndex}:${stepId}`;

    if (step.dialogue && !state.seen[key]) {
        state.seen[key] = true;
        renderDialogue(step.dialogue, () => renderStep(m, stepId));
        return;
    }

    const root = body();
    root.replaceChildren();
    const options = step.options.filter((o) => !o.condition || o.condition(state));
    let locked = false;

    root.append(
        el("p", "step-label", tr(step.label)),
        el("h2", "", tr(step.title)),
        el("p", "muted", tr(step.text))
    );

    const go = (next) => (next ? renderStep(m, next) : finishMission(m));
    const lockAll = () => {
        locked = true;
        Timer.stop();
        root.querySelectorAll("button").forEach((b) => (b.disabled = true));
    };

    const choose = (opt, auto) => {
        if (locked) return;
        lockAll();
        applyOption(opt, auto);
        const next = resolve(opt.next);
        setTimeout(() => {
            if (opt.dialogue) renderDialogue(opt.dialogue, () => go(next));
            else go(next);
        }, 400);
    };

    const list = el("div", "options");
    options.forEach((opt) => {
        const btn = el("button", "option", tr(opt.text));
        btn.type = "button";
        btn.addEventListener("click", () => choose(opt, false));
        list.append(btn);
    });
    root.append(list);

    // Phone: every contact can be called; the right one helps.
    if (step.calls) {
        const called = state.called[key] || [];
        const phone = el("div", "phone");
        phone.append(el("p", "phone-title", t("phoneTitle")), el("p", "phone-hint", t("phoneHint")));
        const grid = el("div", "phone-list");
        state.contacts.forEach((id) => {
            const btn = el("button", "contact");
            btn.type = "button";
            btn.append(
                el("strong", "", personName(id)),
                el("span", "", tr(PEOPLE[id].role) + (called.includes(id) ? ` · ${t("called")}` : ""))
            );
            btn.disabled = called.includes(id);
            btn.addEventListener("click", () => {
                if (locked) return;
                lockAll();
                makeCall(m, stepId, key, id);
            });
            grid.append(btn);
        });
        phone.append(grid);
        root.append(phone);
    }

    Timer.start(resolve(m.timeLimit), () => choose(options[options.length - 1], true));
}

function makeCall(m, stepId, key, id) {
    const step = m.steps[stepId];
    (state.called[key] = state.called[key] || []).push(id);

    const call = resolve(step.calls[id]) || {
        log: t("callNoHelp", { name: personName(id) }),
        minutes: 2,
        back: true,
        dialogue: [
            { who: "me", text: step.ask || L("Hi, it's {name}. Can you help me with something?", "Ahoj, tady {name}. Můžeš mi s něčím pomoct?") },
            { who: id, text: PEOPLE[id].noHelp || L("Sorry, I can't help with that.", "Promiň, s tím ti nepomůžu.") }
        ]
    };

    applyOption(call, false);
    if (call.helped && !state.helpers.includes(id)) state.helpers.push(id);

    const next = call.back ? stepId : resolve(call.next);
    renderDialogue(call.dialogue || [], () => (next ? renderStep(m, next) : finishMission(m)),
        t("calling", { name: personName(id) }));
}

function finishMission(m) {
    Timer.hide();
    const r = m.evaluate(state);
    if (r.rep) changeRep(r.rep);
    const delta = state.rep - state.missionRepStart;
    state.results.push({ title: tr(m.title), status: tr(r.status), success: r.success, delta });
    showMissionResult(r, delta);
}

/* ------------------------------------------------------------------ */
/* 6. Screens                                                          */
/* ------------------------------------------------------------------ */

function fillDetails(rows) {
    const dl = $("result-details");
    dl.replaceChildren();
    rows.forEach(([label, value, cls]) => dl.append(el("dt", "", label), el("dd", cls || "", value)));
}

function fillList(title, lines) {
    $("result-list-title").textContent = title;
    const ul = $("result-list");
    ul.replaceChildren();
    lines.forEach((line) => ul.append(el("li", "", line)));
}

const namesOf = (ids, empty) => (ids.length ? ids.map(personName).join(", ") : empty);

function showMissionResult(r, delta) {
    showScreen("screen-result");
    const n = state.missionIndex + 1;
    $("result-eyebrow").textContent = `${t("completed", { n: pad(n) })} · ${dayName(state.day)}`;
    $("result-title").textContent = r.success ? t("resultGood") : t("resultBad");
    $("result-message").textContent = r.message;

    fillDetails([
        [t("resStatus"), tr(r.status), r.success ? "good" : "bad"],
        [t("resTime"), `${dayName(state.day)} ${formatTime(state.time)}`],
        [t("resRepChange"), signed(delta), delta >= 0 ? "good" : "bad"],
        [t("resRep"), `${state.rep}/100`, repClass(state.rep)],
        [t("resContacts"), String(state.contacts.length)]
    ]);
    fillList(t("yourDecisions"), state.log);

    const btn = $("btn-next");
    btn.classList.remove("hidden");
    btn.textContent = n < MISSIONS.length ? t("nextMission", { n: pad(n + 1) }) : t("toFinal");
}

function showFinal() {
    showScreen("screen-result");
    const rank = RANKS.find((r) => state.rep >= r.min);
    $("result-eyebrow").textContent = t("finalEyebrow");
    $("result-title").textContent = `${state.name}: ${tr(rank.title)}`;
    $("result-message").textContent = tr(rank.text);

    fillDetails([
        [t("resRep"), `${state.rep}/100`, rank.cls],
        [t("resWarnings"), String(state.warnings), state.warnings ? "bad" : "good"],
        [t("resHelpers"), namesOf(state.helpers, t("nobody"))],
        [t("resContacts"), namesOf(state.contacts, t("noContacts"))]
    ]);
    fillList(
        t("missionResults"),
        state.results.map((r, i) => `${t("mission", { n: pad(i + 1) })} · ${r.title}: ${r.status} (${signed(r.delta)})`)
    );
    $("btn-next").classList.add("hidden");
}

function applyLanguage() {
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-i18n]").forEach((node) => {
        node.textContent = t(node.dataset.i18n);
    });
    $("player-name").placeholder = t("namePlaceholder");
    const rules = $("rules-list");
    rules.replaceChildren();
    UI[lang].rules.forEach((rule) => rules.append(el("li", "", rule)));
    document.querySelectorAll(".lang-btn").forEach((b) =>
        b.classList.toggle("active", b.dataset.lang === lang));
}

/* ---------- Events ---------- */

document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
        lang = btn.dataset.lang;
        applyLanguage();
    });
});

function startGame() {
    const name = $("player-name").value.trim();
    if (!name) {
        $("name-error").classList.remove("hidden");
        $("player-name").focus();
        return;
    }
    $("name-error").classList.add("hidden");
    resetState(name);
    startMission(0);
}

$("btn-start").addEventListener("click", startGame);
$("player-name").addEventListener("keydown", (e) => {
    if (e.key === "Enter") startGame();
});

$("btn-next").addEventListener("click", () => {
    if (state.missionIndex < MISSIONS.length - 1) startMission(state.missionIndex + 1);
    else showFinal();
});

$("btn-restart").addEventListener("click", () => {
    Timer.hide();
    showScreen("screen-start");
    $("player-name").focus();
});

applyLanguage();
