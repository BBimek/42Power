// App shell: login, journey map of levels, contacts and handbook, and level start.
import { t, tc, esc, toggleLang, setLang, getLang } from './i18n.js';
import { loadContent, login, currentSession, logout, loadProgress, saveLevelResult, isUnlocked } from './data.js';
import { LevelSession } from './game-ui.js';

const $ = (sel) => document.querySelector(sel);
let content = null;
let session = null;
let current = null; // active LevelSession
let screen = 'login';
let libraryKind = 'contacts';

function show(name) {
  screen = name;
  document.querySelectorAll('.screen').forEach((s) => { s.hidden = s.id !== `screen-${name}`; });
  translateStatic();
  if (name === 'journey') renderJourney();
  if (name === 'library') renderLibrary();
  window.scrollTo(0, 0);
}

function translateStatic() {
  document.querySelectorAll('[data-t]').forEach((n) => { n.textContent = t(n.dataset.t); });
  document.querySelectorAll('.lang-toggle').forEach((b) => { b.textContent = `🌐 ${t('lang')}`; });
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
          <span class="stars">${stars}</span>
          ${open ? `<button class="btn primary small" data-level="${i}">${rec ? t('replay') : t('play')}</button>` : `<span class="muted small">🔒 ${t('locked')}</span>`}
        </div>
      </div></li>`;
  }).join('');
  document.querySelectorAll('[data-level]').forEach((b) => { b.onclick = () => startLevel(Number(b.dataset.level)); });

  const tips = t('duckTips');
  $('#duck-tip').textContent = tips[Math.floor(Math.random() * tips.length)];
  $('#badge-list').innerHTML = content.levels.filter((l) => l.badge).map((l) =>
    `<span class="badge ${progress.badges.includes(l.badge.id) ? '' : 'off'}">${l.badge.icon} ${esc(tc(l.badge.name))}</span>`).join('');
  const xp = Object.values(progress.levels).reduce((s, r) => s + (r.xp || 0), 0);
  $('#progress-mini').innerHTML = `
    <div><b>${xp}</b>XP</div>
    <div><b>${Object.values(progress.levels).reduce((s, r) => s + (r.stars || 0), 0)}/${content.levels.length * 3}</b>★</div>
    <div><b>${progress.contacts.length}/${content.contacts.contacts.length}</b>${t('contacts')}</div>
    <div><b>${progress.policies.length}/${content.policies.policies.length}</b>${t('handbook')}</div>`;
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
    : content.policies.policies.map((p) => {
      const known = progress.policies.includes(p.id);
      return `<article class="card ${known ? '' : 'lib-card locked'}">
        <span class="tag">${esc(tc(content.policies.topics[p.topic]))}</span>
        <h3>${known ? '📘' : '🔒'} ${esc(tc(p.title))}</h3>
        <p class="small">${known ? esc(tc(p.text)) : t('policyLocked')}</p></article>`;
    }).join('');
}

function startLevel(index) {
  const level = content.levels[index];
  show('game');
  current = new LevelSession(level, content, (result, again) => {
    current = null;
    if (result) saveLevelResult(session.user, result);
    if (again) startLevel(index); else show('journey');
  });
}

function wire() {
  document.querySelectorAll('.lang-toggle').forEach((b) => {
    b.onclick = () => {
      toggleLang();
      translateStatic();
      if (screen === 'journey') renderJourney();
      if (screen === 'library') renderLibrary();
      if (current) current.renderAll();
    };
  });
  document.querySelectorAll('[data-go]').forEach((b) => {
    b.onclick = () => {
      const go = b.dataset.go;
      if (go === 'contacts' || go === 'handbook') { libraryKind = go; show('library'); } else show(go);
    };
  });
  $('#logout').onclick = () => { logout(); session = null; show('login'); };
  $('#login-form').onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const s = await login(f.get('user'), f.get('password'));
    $('#login-error').hidden = !!s;
    $('#login-error').textContent = t('loginFailed');
    if (s) { session = s; show('journey'); }
  };
}

async function init() {
  setLang(getLang());
  wire();
  translateStatic();
  try {
    content = await loadContent();
  } catch (err) {
    document.body.innerHTML = `<p style="padding:2rem">Could not load game content: ${esc(err.message)}. Start the app with <code>make run</code>.</p>`;
    return;
  }
  session = currentSession();
  show(session ? 'journey' : 'login');
}

init();
