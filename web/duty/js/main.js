// App shell: journey map of levels, contacts and handbook, and level start.
// Leader Hub puts the game into its page at #/duty with mount() and removes it with unmount() (web/js/duty-view.js).
import { t, tc, esc, setLang, getLang } from './i18n.js';
import { loadContent, currentSession, initProgress, loadProgress, saveLevelResult, saveTestResult, saveLevelQuiz, claimVoucher, isUnlocked, totalStars, totalXp } from './data.js';
import { LevelSession } from './game-ui.js';
import { openModal, closeModal, toast } from './ui-common.js';
import { MARKUP } from './markup.js';
import { TestSession, LevelQuiz, openModule, shortTestStatus, testLength, bestTest, practisedModules, levelsForModule, modulePolicies } from './study.js';

const $ = (sel) => document.querySelector(sel);
let root = null; // the hub element the game lives in
let content = null;
let session = null;
let current = null; // active LevelSession
let currentTest = null; // active TestSession or LevelQuiz
let screen = 'login';
let libraryKind = 'contacts';

function show(name) {
  screen = name;
  root.querySelectorAll('.screen').forEach((s) => { s.hidden = s.id !== `screen-${name}`; });
  translateStatic();
  if (name === 'journey') renderJourney();
  if (name === 'library') renderLibrary();
  placeScreen();
}

// Height of the hub's top bar when it stays pinned at the top (on phones).
function pinnedTop() {
  const bar = document.getElementById('topbar');
  return bar && getComputedStyle(bar).position === 'sticky' ? bar.getBoundingClientRect().bottom : 0;
}

// The map screen fills the window below the hub's pinned bar and is scrolled fully into view.
// Other screens start at the top of the game.
function placeScreen() {
  if (!root) return;
  const top = pinnedTop();
  root.style.setProperty('--duty-top', `${top}px`);
  const y = root.getBoundingClientRect().top + window.scrollY - top - (screen === 'game' ? 8 : 16);
  if (screen === 'game' || window.scrollY > y) window.scrollTo(0, Math.max(0, y));
}

function translateStatic() {
  root.querySelectorAll('[data-t]').forEach((n) => { n.textContent = t(n.dataset.t); });
}

function renderJourney() {
  const progress = loadProgress(session.user);
  $('#journey-title').textContent = tc(content.journey.title);
  $('#journey-subtitle').textContent = tc(content.journey.subtitle);
  $('#admin-link').hidden = session.role !== 'admin';
  $('#level-path').innerHTML = content.levels.map((lv, i) => {
    const rec = progress.levels[lv.id];
    const open = isUnlocked(progress, content.levels, i);
    const cls = rec?.stars ? 'done' : open ? 'unlocked' : 'locked';
    const stars = [0, 1, 2].map((s) => `<span class="${s < (rec?.stars || 0) ? '' : 'off'}">★</span>`).join('');
    const minutes = Math.round((toMinutes(lv.end) - toMinutes(lv.start)) / 60 * 1.4);
    return `<li class="level-node ${cls}">
      <div class="level-orb" aria-hidden="true">${open ? lv.badge?.icon || '⭐' : '🔒'}</div>
      <div class="level-info">
        <span class="tag">${i + 1} · ⏱ ~${minutes} ${t('minutes')}</span>
        <h3>${esc(tc(lv.title))}</h3>
        <p class="muted small">${esc(tc(lv.subtitle))}</p>
        <div class="level-meta">
          <span class="stars" ${rec?.quizStar ? `title="${esc(t('starByQuiz'))}"` : ''}>${stars}${rec?.quizStar ? ' <small>🎓</small>' : ''}</span>
          ${open ? `<button class="btn ${rec?.stars === 2 ? '' : 'primary'} small" data-level="${i}">${rec ? t('replay') : t('play')}</button>` : `<span class="muted small">🔒 ${t('locked')}</span>`}
          ${quizButton(i, rec, open)}
        </div>
      </div></li>`;
  }).join('');
  document.querySelectorAll('[data-level]').forEach((b) => { b.onclick = () => startLevel(Number(b.dataset.level)); });
  document.querySelectorAll('[data-quiz]').forEach((b) => { b.onclick = () => startLevelQuiz(Number(b.dataset.quiz)); });
  document.querySelectorAll('[data-quiz-locked]').forEach((b) => { b.onclick = () => toast(`🔒 ${t('quizLockedHint')}`); });

  renderXpGoal(progress);
  renderTestCard(progress);
  renderVoucher(progress);

  const tips = t('duckTips');
  $('#duck-tip').textContent = tips[Math.floor(Math.random() * tips.length)];
  // Badges and progress tiles are buttons: a badge explains how to earn it, a tile jumps to its place.
  const badge = (id, earned, label) => `<button type="button" class="badge ${earned ? '' : 'off'}" data-badge="${id}"
    title="${esc(t('badgeHint'))}" aria-label="${esc(label)}: ${esc(t(earned ? 'badgeEarnedState' : 'badgeLockedState'))}">${label}</button>`;
  $('#badge-list').innerHTML = content.levels.filter((l) => l.badge).map((l) =>
    badge(l.badge.id, progress.badges.includes(l.badge.id), `${l.badge.icon} ${esc(tc(l.badge.name))}`)).join('')
    + badge('certified', isCertified(progress), `🎓 ${t('certifiedBadge')}`)
    + badge('onboarded', totalXp(progress) >= xpGoal(), `🏁 ${t('onboardedBadge')}`);
  $('#progress-mini').innerHTML = `
    <button type="button" data-tile="xp"><b>${totalXp(progress)}</b>XP</button>
    <button type="button" data-tile="stars"><b>${totalStars(progress)}/${content.levels.length * 3}</b>★</button>
    <button type="button" data-tile="contacts"><b>${progress.contacts.length}/${content.contacts.contacts.length}</b>${t('contacts')}</button>
    <button type="button" data-tile="handbook"><b>${progress.policies.length}/${content.policies.policies.length}</b>${t('handbook')}</button>`;
  document.querySelectorAll('[data-badge]').forEach((b) => { b.onclick = () => openBadge(b.dataset.badge); });
  document.querySelectorAll('[data-tile]').forEach((b) => { b.onclick = () => openTile(b.dataset.tile); });
}

// The quiz for the third star is always on the level card, so players know it exists.
// It is locked until the level's best result is 2 stars and disappears at 3 stars.
function quizButton(i, rec, open) {
  const stars = rec?.stars || 0;
  if (stars >= 3) return '';
  if (open && stars === 2) return `<button class="btn primary small" data-quiz="${i}" title="${esc(t('quizOffer'))}">🎓 ${t('quizForStar')}</button>`;
  return `<button class="btn small quiz-locked" aria-disabled="true" data-quiz-locked="${i}" title="${esc(t('quizLockedHint'))}">🔒 ${t('quizForStar')}</button>`;
}

// Scrolls to a part of the journey screen and flashes it so the eye finds it.
function focusOn(sel) {
  const n = $(sel);
  n.scrollIntoView({ behavior: 'smooth', block: 'center' });
  n.classList.remove('flash'); void n.offsetWidth; n.classList.add('flash');
}

function openTile(kind) {
  if (kind === 'xp') focusOn('#xp-goal');
  else if (kind === 'stars') focusOn('#level-path');
  else { libraryKind = kind; show('library'); }
}

// Badge details: what it is, how to earn it and a shortcut to do it.
function openBadge(id) {
  const progress = loadProgress(session.user);
  const index = content.levels.findIndex((l) => l.badge?.id === id);
  let icon, name, earned, how, extra = '', action = '';
  if (index >= 0) {
    const lv = content.levels[index];
    const rec = progress.levels[lv.id];
    const open = isUnlocked(progress, content.levels, index);
    ({ icon } = lv.badge); name = tc(lv.badge.name);
    earned = progress.badges.includes(id);
    how = t('badgeHowLevel', { n: index + 1, title: tc(lv.title) });
    extra = `<p class="small">${t('bestResult')}: <span class="stars">${[0, 1, 2].map((s) => `<span class="${s < (rec?.stars || 0) ? '' : 'off'}">★</span>`).join('')}</span>
      ${rec ? ` · ${rec.xp} XP` : ''}</p>${open ? '' : `<p class="muted small">🔒 ${t('levelLockedHint')}</p>`}`;
    if (open) action = `<button class="btn primary" data-act="play">${rec ? t('replay') : t('play')} · ${index + 1}</button>`;
  } else if (id === 'certified') {
    icon = '🎓'; name = t('certifiedBadge'); earned = isCertified(progress);
    how = t('badgeHowCert', { pass: passMark() });
    const best = bestTest(progress);
    extra = `<p class="small">${best ? `${t('bestResult')}: <b>${best.percent}%</b>` : t('notTaken')}</p>`;
    action = `<button class="btn primary" data-act="test">${t('takeTest')}</button>`;
  } else {
    icon = '🏁'; name = t('onboardedBadge'); earned = totalXp(progress) >= xpGoal();
    how = t('badgeHowOnboarded', { goal: xpGoal() });
    extra = `<p class="small">${t('yourProgress')}: <b>${totalXp(progress)} / ${xpGoal()} XP</b></p>`;
    action = `<button class="btn primary" data-act="xp">${t('showProgress')}</button>`;
  }
  openModal(`<div class="badge-detail ${earned ? 'earned' : ''}">
      <div class="badge-big" aria-hidden="true">${icon}</div>
      <span class="tag">${earned ? '✅ ' + t('badgeEarnedState') : '🔒 ' + t('badgeLockedState')}</span>
      <h2>${esc(name)}</h2><p>${esc(how)}</p>${extra}</div>
    <div class="modal-actions"><button class="btn ghost" data-act="close">${t('close')}</button>${action}</div>`, (card) => {
    card.querySelectorAll('[data-act]').forEach((b) => {
      b.onclick = () => {
        closeModal();
        if (b.dataset.act === 'play') startLevel(index);
        if (b.dataset.act === 'test') startTest('full');
        if (b.dataset.act === 'xp') focusOn('#xp-goal');
      };
    });
  });
}

const xpGoal = () => content.journey.xpGoal || 2400;
const passMark = () => content.quiz.passPercent;
// Certification follows the current pass mark, so raising it also applies to older attempts.
const isCertified = (p) => p.tests.some((r) => r.percent >= passMark());

// Onboarding goal: collect a set amount of XP instead of sitting through a long presentation.
// The bar animates from the XP the player saw last time, so progress after a level is visible.
function renderXpGoal(progress) {
  const goal = xpGoal();
  const xp = totalXp(progress);
  const ranks = (content.journey.ranks || []).filter((r) => r.xp <= goal).sort((a, b) => a.xp - b.xp);
  const current = [...ranks].reverse().find((r) => xp >= r.xp);
  const next = ranks.find((r) => xp < r.xp);
  const pct = (v) => Math.min(100, (v / goal) * 100);
  const seenKey = `lod.xpSeen.${session.user}`;
  const seen = Number(sessionStorage.getItem(seenKey) ?? xp);
  sessionStorage.setItem(seenKey, String(xp));
  const gain = xp - seen;
  const done = xp >= goal;
  const box = $('#xp-goal');
  box.classList.toggle('complete', done);
  box.innerHTML = `
    <div class="xp-goal-head">
      <h2 id="xp-goal-title">${current ? `${current.icon} ` : ''}${t('xpGoalTitle')}${current ? ` · ${esc(tc(current.name))}` : ''}</h2>
      <span class="xp-goal-num">${xp.toLocaleString()} <small>/ ${goal.toLocaleString()} XP</small>${gain > 0 ? `<span class="xp-gain">+${gain} XP</span>` : ''}</span>
    </div>
    <div class="xp-track" role="progressbar" aria-valuemin="0" aria-valuemax="${goal}" aria-valuenow="${Math.min(xp, goal)}"
      aria-label="${esc(t('xpOnboarding', { xp, goal }))}">
      <div class="xp-fill" style="width:${pct(seen)}%"></div>
      ${ranks.filter((r) => r.xp > 0 && r.xp < goal).map((r) => `<span class="xp-tick ${xp >= r.xp ? 'reached' : ''}" style="left:${pct(r.xp)}%"></span>`).join('')}
    </div>
    <ol class="xp-ranks">${ranks.map((r) => `<li class="${xp >= r.xp ? 'reached' : ''} ${r === current ? 'current' : ''}" title="${r.xp} XP">${r.icon} <span class="rank-name">${esc(tc(r.name))}</span></li>`).join('')}</ol>
    <p class="small ${done ? '' : 'muted'}" style="margin:0">${done ? `🎉 ${t('xpDone', { goal })}`
      : `${t('xpExplain', { goal })}${next ? ` ${t('xpNextRank', { rank: `${next.icon} ${esc(tc(next.name))}`, xp: next.xp })}` : ''}`}</p>`;
  // Next frame: grow the bar to the current value so the gain is animated.
  requestAnimationFrame(() => requestAnimationFrame(() => { box.querySelector('.xp-fill').style.width = `${pct(xp)}%`; }));
}

// Knowledge test card: full test always open, short test unlocked by stars or XP.
function renderTestCard(progress) {
  const short = shortTestStatus(content, progress);
  const best = bestTest(progress);
  const fullN = testLength(content, progress, 'full');
  const shortN = testLength(content, progress, 'short');
  $('#test-card').innerHTML = `
    <h3>🎓 ${t('testTitle')}</h3>
    <p class="small">${t('testDesc', { pass: content.quiz.passPercent })}</p>
    <p class="small">${best ? `${t('bestResult')}: <b>${best.percent}%</b> ${best.percent >= passMark() ? '✅' : ''}` : `<span class="muted">${t('notTaken')}</span>`}
      ${isCertified(progress) ? ` · <b class="ok">${t('certifiedBadge')}</b>` : ''}</p>
    <div class="test-buttons">
      <button class="btn ${short.open ? '' : 'primary'}" data-test="full">${t('testFull')} · ${fullN} ${t('questions')}</button>
      ${short.open
        ? `<button class="btn primary" data-test="short">${t('testShort')} · ${shortN} ${t('questions')}</button>
           <p class="muted small">${t('shortExplain')}</p>`
        : `<p class="muted small">🔒 ${t('shortLocked', { stars: short.needStars, xp: short.needXp, haveStars: short.stars, haveXp: short.xp })}</p>`}
    </div>`;
  document.querySelectorAll('[data-test]').forEach((b) => { b.onclick = () => startTest(b.dataset.test); });
}

function startTest(mode) {
  show('test');
  currentTest = new TestSession(content, loadProgress(session.user), mode, {
    onSave: (r) => saveTestResult(session.user, r),
    onExit: () => { currentTest = null; show('journey'); },
    onPlay: (index) => { currentTest = null; startLevel(index); },
    isOpen: (index) => isUnlocked(loadProgress(session.user), content.levels, index),
  });
}

// Demo voucher code, the same for a user every time. Not a real code.
function voucherCode(user) {
  const { prefix = 'DEMO' } = content.journey.reward.voucher;
  let h = 2166136261;
  for (const ch of `${user}|${prefix}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const s = h.toString(36).toUpperCase().padStart(8, '0').slice(-8);
  return `${prefix}-${s.slice(0, 4)}-${s.slice(4)}`;
}

// Reward for a perfect journey: 3 stars in every level win a Škoda Shop voucher.
// Before that, the card shows how many stars are still missing.
function renderVoucher(progress) {
  const box = $('#voucher-card');
  const v = content.journey.reward?.voucher;
  box.hidden = !v;
  if (!v) return;
  const total = content.levels.length * 3;
  const have = totalStars(progress);
  const won = have >= total || !!progress.voucher;
  const isNew = have >= total && !progress.voucher;
  if (isNew) progress = claimVoucher(session.user, voucherCode(session.user));
  box.classList.toggle('won', won);
  const voucher = () => `<div class="voucher">
      <span class="voucher-brand">Škoda Shop</span>
      <div class="voucher-value">${esc(tc(v.value))}</div>
      <p class="small">${t('voucherValid')}: ${esc(tc(v.items))}</p>
      <div class="voucher-code"><span class="small">${t('voucherCode')}</span> <b>${esc(progress.voucher.code)}</b></div>
    </div>
    <p class="muted small">${t('voucherDemo')}</p>`;
  box.innerHTML = won
    ? `<h3>🎁 ${t('voucherTitle')}</h3><p class="small">${t('voucherWon')}</p>${voucher()}`
    : `<h3>🎁 ${t('voucherTitle')}</h3>
      <p class="small">${t('voucherLocked', { total, value: tc(v.value) })}</p>
      <div class="voucher-progress" role="progressbar" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${have}" aria-label="${have}/${total} ★">
        <span class="track"><i style="width:${(have / total) * 100}%"></i></span><b>${have}/${total} ★</b></div>
      <p class="muted small">${t('voucherNeed', { n: total - have })}</p>`;
  if (isNew) {
    openModal(`<div class="badge-detail earned"><div class="badge-big" aria-hidden="true">🎁</div>
        <h2>${t('voucherTitle')}</h2><p>${t('voucherWon')}</p></div>${voucher()}
      <div class="modal-actions"><button class="btn primary" data-close>${t('close')}</button></div>`, (card) => {
      card.querySelector('[data-close]').onclick = closeModal;
    });
  }
}

const toMinutes = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };

function renderLibrary() {
  const progress = loadProgress(session.user);
  const isContacts = libraryKind === 'contacts';
  $('#library-title').textContent = t(isContacts ? 'contacts' : 'handbook');
  const locName = (id) => tc(content.locations.locations.find((l) => l.id === id)?.name);
  $('#library-list').innerHTML = isContacts
    ? content.contacts.contacts.map((c) => {
      const met = progress.contacts.includes(c.id);
      return `<article class="card lib-card ${met ? '' : 'locked'}">
        <span class="avatar">${met ? esc(c.initials) : '?'}</span>
        <div><h3>${met ? esc(c.name) : '???'}</h3><span class="tag">${esc(tc(c.role))}</span>
        <p class="small">${met ? esc(tc(c.helps)) : t('contactsLocked')}</p>
        <p class="muted small">📍 ${esc(locName(c.location))}</p></div></article>`;
    }).join('')
    : renderHandbook(progress);
  document.querySelectorAll('[data-module]').forEach((b) => { b.onclick = () => openModule(content, b.dataset.module, startLevel); });
  document.querySelectorAll('[data-play]').forEach((b) => { b.onclick = () => startLevel(Number(b.dataset.play)); });
}

// Handbook: study modules first (always readable), each with the rules learned in levels.
function renderHandbook(progress) {
  const practised = practisedModules(content, progress);
  const rule = (p) => {
    const known = progress.policies.includes(p.id);
    return `<li class="${known ? '' : 'locked'}"><b>${known ? '📘' : '🔒'} ${esc(tc(p.title))}</b>
      <span class="small">${known ? esc(tc(p.text)) : t('policyLocked')}</span></li>`;
  };
  const modules = content.modules.modules.map((m) => {
    const rules = modulePolicies(content, m.id);
    const levels = levelsForModule(content, m.id);
    const known = rules.filter((p) => progress.policies.includes(p.id)).length;
    return `<article class="card module-card" id="module-${m.id}">
      <span class="tag">${practised.has(m.id) ? '✅' : '📖'} ${known}/${rules.length} ${t('rulesLearned')}</span>
      <h3>${m.icon} ${esc(tc(m.title))}</h3>
      <p class="small">${esc(tc(m.summary))}</p>
      <div class="module-actions">
        <button class="btn small primary" data-module="${m.id}">📖 ${t('study')}</button>
        ${levels.map(({ level, index }) => (isUnlocked(progress, content.levels, index)
          ? `<button class="btn small" data-play="${index}" title="${esc(tc(level.title))}">🎮 ${index + 1}</button>`
          : `<span class="small muted" title="${esc(tc(level.title))}">🔒 ${index + 1}</span>`)).join('')}
      </div>
      <ul class="rule-list">${rules.map(rule).join('')}</ul></article>`;
  }).join('');
  const other = content.policies.policies.filter((p) => !p.module);
  return `${modules}<article class="card module-card"><span class="tag">🏭 ${t('practiceRules')}</span>
    <h3>${t('plantRules')}</h3><ul class="rule-list">${other.map(rule).join('')}</ul></article>`;
}

// next: 'again' replays, 'quiz' opens the level quiz, anything else goes back to the journey.
function startLevel(index) {
  const level = content.levels[index];
  const bestStars = loadProgress(session.user).levels[level.id]?.stars || 0;
  show('game');
  current = new LevelSession(level, content, (result, next) => {
    current = null;
    if (result) saveLevelResult(session.user, result);
    if (next === 'again') startLevel(index);
    else if (next === 'quiz') startLevelQuiz(index);
    else show('journey');
  }, { bestStars });
  requestAnimationFrame(placeScreen); // the map screen is filled now, so it can be scrolled fully into view
}

// Quiz for the third star of a level whose best result is 2 stars.
function startLevelQuiz(index) {
  const level = content.levels[index];
  show('test');
  currentTest = new LevelQuiz(content, loadProgress(session.user), index, {
    onSave: (r) => saveLevelQuiz(session.user, level.id, r.passed),
    onExit: () => { currentTest = null; show('journey'); },
    onPlay: (i) => { currentTest = null; startLevel(i); },
  });
}

function wire() {
  root.querySelectorAll('[data-go]').forEach((b) => {
    b.onclick = () => {
      const go = b.dataset.go;
      if (go === 'contacts' || go === 'handbook') { libraryKind = go; show('library'); } else show(go);
    };
  });
  $('#test-quit').onclick = () => {
    if (!currentTest?.result && currentTest?.answers.length && !confirm(t('quitTest'))) return;
    currentTest = null; show('journey');
  };
}

// The hub's language switch: redraw the current screen in the new language, keep the game running.
export function setLanguage(lang) {
  if (!['en', 'cs'].includes(lang) || lang === getLang()) return;
  setLang(lang);
  if (!root) return;
  translateStatic();
  if (screen === 'journey') renderJourney();
  if (screen === 'library') renderLibrary();
  if (current) current.renderAll();
  if (currentTest && screen === 'test') currentTest.render();
}

const onResize = () => { if (root && screen === 'game') root.style.setProperty('--duty-top', `${pinnedTop()}px`); };

// Puts the game into a hub element and opens the journey screen. Content is loaded once per page.
export async function mount(element, lang) {
  unmount();
  root = element;
  root.classList.add('duty-app');
  root.innerHTML = MARKUP;
  setLang(['en', 'cs'].includes(lang) ? lang : getLang());
  wire();
  translateStatic();
  window.addEventListener('resize', onResize);
  session = await currentSession();
  if (!session) { location.hash = '#/login'; return; } // the game uses the Leader Hub login
  try {
    const [loaded] = await Promise.all([content ? content : loadContent(), initProgress()]);
    content = loaded;
  } catch (err) {
    if (root === element) root.innerHTML = `<p class="state-panel" role="alert">${esc(t('loadError'))}: ${esc(err.message)}</p>`;
    return;
  }
  if (root === element) show('journey');
}

// Stops a running level (its clock and keyboard shortcuts) when the player leaves #/duty.
export function unmount() {
  if (current) current.stop();
  current = null;
  currentTest = null;
  window.removeEventListener('resize', onResize);
  root = null;
}
