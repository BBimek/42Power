// Content admin: edit, reorder and add game content without touching code.
import { login, currentSession } from './data.js';
import { esc } from './i18n.js';

const $ = (s) => document.querySelector(s);
const BASE_FILES = ['journey.json', 'team.json', 'contacts.json', 'policies.json', 'modules.json', 'quiz.json', 'locations.json'];
let session = currentSession();
let files = [];
let currentFile = null;

const status = (msg, bad = false) => { $('#status').textContent = msg; $('#status').className = `small ${bad ? 'error' : 'muted'}`; };
const getJSON = async (f) => (await fetch(`/content/${f}`, { cache: 'no-store' })).json();

async function save(file, data) {
  const res = await fetch(`/api/content/${file}`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error((await res.json()).error || res.statusText);
}

function parseEditor() {
  try { return JSON.parse($('#editor').value); } catch (e) { status(`Invalid JSON: ${e.message}`, true); return null; }
}
function setEditor(data) { $('#editor').value = JSON.stringify(data, null, 2); renderEvents(data); }

async function refreshFiles() {
  const journey = await getJSON('journey.json');
  files = [...BASE_FILES, ...journey.levels];
  // Level files can be moved up or down; the journey plays them in this order.
  $('#file-list').innerHTML = files.map((f) => {
    const li = journey.levels.indexOf(f);
    const move = li < 0 ? '' : `<span class="row-actions"><button data-move="-1" data-l="${li}" title="Move level up">↑</button><button data-move="1" data-l="${li}" title="Move level down">↓</button></span>`;
    return `<li><button class="btn ghost small ${f === currentFile ? 'active' : ''}" data-f="${esc(f)}">${esc(f)}</button>${move}</li>`;
  }).join('');
  document.querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => openFile(b.dataset.f); });
  document.querySelectorAll('[data-move]').forEach((b) => { b.onclick = () => moveLevel(journey, Number(b.dataset.l), Number(b.dataset.move)); });
}

async function moveLevel(journey, i, dir) {
  const j = i + dir;
  if (j < 0 || j >= journey.levels.length) return;
  [journey.levels[i], journey.levels[j]] = [journey.levels[j], journey.levels[i]];
  try { await save('journey.json', journey); status('Level order saved.'); } catch (e) { status(`Save failed: ${e.message}`, true); }
  if (currentFile === 'journey.json') setEditor(journey);
  refreshFiles();
}

async function openFile(f) {
  currentFile = f;
  $('#file-name').textContent = f;
  setEditor(await getJSON(f));
  status('Loaded.');
  refreshFiles();
}

// Level files get a table to duplicate and delete events and follow-ups.
function renderEvents(data) {
  const isLevel = Array.isArray(data?.events);
  $('#event-tools').hidden = !isLevel;
  if (!isLevel) return;
  // Events play by their "at" time. Follow-ups start "delay" minutes after a "next" triggers them.
  const row = (list) => (ev, i) => `<tr>
    <td>${list === 'events' ? esc(ev.at) : `${ev.bonus ? '🎁' : '↪'} +${esc(ev.delay)}′`}</td><td>${esc(ev.title?.en ?? ev.id)}</td><td>${ev.type === 'email' ? '📧 inbox' : esc(ev.location)}</td><td>${esc(ev.type)}</td>
    <td class="row-actions">
      <button data-a="dup" data-l="${list}" data-i="${i}" title="Duplicate">⧉</button><button data-a="del" data-l="${list}" data-i="${i}" title="Delete">✕</button>
    </td></tr>`;
  $('#event-rows').innerHTML = data.events.map(row('events')).join('') + (data.followups || []).map(row('followups')).join('');
  document.querySelectorAll('[data-a]').forEach((b) => { b.onclick = () => editEvent(b.dataset.a, b.dataset.l, Number(b.dataset.i)); });
}

function editEvent(action, list, i) {
  const data = parseEditor();
  if (!data) return;
  const ev = data[list];
  if (action === 'dup') ev.splice(i + 1, 0, { ...structuredClone(ev[i]), id: `${ev[i].id}-copy` });
  if (action === 'del' && confirm(`Delete event "${ev[i].id}"?`)) ev.splice(i, 1);
  setEditor(data);
  status('Edited. Remember to save.');
}

const eventTemplate = (at = '09:00') => ({
  id: `event-${Date.now().toString(36)}`, at, location: 'office', type: 'task', topic: 'leadership',
  title: { en: 'New event', cs: 'Nová událost' }, text: { en: 'Describe the situation.', cs: 'Popište situaci.' },
  expires: 45, duration: 20, needs: { people: 1, maxPeople: 2, skills: { people: 1 } },
  decision: { policy: 'feedback', prompt: { en: 'What do you do?', cs: 'Co uděláte?' }, options: [
    { text: { en: 'Right answer', cs: 'Správná odpověď' }, correct: true, feedback: { en: 'Why it is right.', cs: 'Proč je správná.' } },
    { text: { en: 'Wrong answer', cs: 'Špatná odpověď' }, correct: false, feedback: { en: 'Why it is wrong.', cs: 'Proč je špatná.' } },
  ] },
  success: { xp: 30, trust: 3 }, failure: { trust: -3 },
});

// Email quest: no place or people. "from" is a team member id, a contact id or { en, cs }.
const emailTemplate = (at = '09:00') => {
  const { location, duration, needs, ...rest } = eventTemplate(at);
  return { ...rest, id: `email-${Date.now().toString(36)}`, type: 'email', from: 'lucie',
    title: { en: 'Email subject', cs: 'Předmět e-mailu' }, text: { en: 'Email text.', cs: 'Text e-mailu.' },
    decision: { ...rest.decision, prompt: { en: 'How do you reply?', cs: 'Jak odpovíte?' } } };
};

function wire() {
  $('#btn-format').onclick = () => { const d = parseEditor(); if (d) { setEditor(d); status('Formatted.'); } };
  $('#btn-validate').onclick = () => { const d = parseEditor(); if (d) { renderEvents(d); status('JSON is valid. Run "make check" to verify all references.'); } };
  $('#btn-save').onclick = async () => {
    const d = parseEditor();
    if (!d || !currentFile) return;
    try { await save(currentFile, d); status(`Saved ${currentFile}.`); } catch (e) { status(`Save failed: ${e.message}`, true); }
  };
  $('#btn-add-event').onclick = () => {
    const d = parseEditor();
    if (!d) return;
    d.events.push(eventTemplate(d.start));
    setEditor(d);
    status('Event added at the end. Edit it in the JSON, then save.');
  };
  $('#btn-add-email').onclick = () => {
    const d = parseEditor();
    if (!d) return;
    d.events.push(emailTemplate(d.start));
    setEditor(d);
    status('Email added at the end. Set "from", the text and the replies, then save.');
  };
  // A follow-up has no time. Point an option's "next" (or an event's next.success / next.failure) at its id.
  $('#btn-add-followup').onclick = () => {
    const d = parseEditor();
    if (!d) return;
    const { at, ...rest } = eventTemplate();
    const f = { ...rest, id: `followup-${Date.now().toString(36)}`, delay: 15, bonus: true, title: { en: 'Bonus activity', cs: 'Bonusová aktivita' } };
    (d.followups ||= []).push(f);
    setEditor(d);
    status(`Follow-up "${f.id}" added. Add "next": "${f.id}" to an option to trigger it, then save.`);
  };
  $('#editor').addEventListener('change', () => { const d = parseEditor(); if (d) renderEvents(d); });
  $('#new-level').onsubmit = async (e) => {
    e.preventDefault();
    const slug = new FormData(e.target).get('slug');
    const file = `levels/${slug}.json`;
    const journey = await getJSON('journey.json');
    if (journey.levels.includes(file)) return status('That level already exists.', true);
    const level = {
      id: slug, title: { en: 'New level', cs: 'Nová úroveň' }, subtitle: { en: 'Short description', cs: 'Krátký popis' },
      intro: { en: 'Briefing shown before the shift.', cs: 'Úvod zobrazený před směnou.' },
      start: '08:00', end: '12:00', team: ['jana', 'lucie'], stats: { trust: 50, reputation: 50, budget: 5000 },
      stars: [30, 60, 90], badge: { id: slug, icon: '🎖️', name: { en: 'New badge', cs: 'Nový odznak' } },
      events: [eventTemplate('08:15')],
    };
    try {
      await save(file, level);
      journey.levels.push(file);
      await save('journey.json', journey);
      await openFile(file);
      status(`Created ${file} and added it to the journey.`);
    } catch (err) { status(`Create failed: ${err.message}`, true); }
  };
  $('#admin-login-form').onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const s = await login(f.get('user'), f.get('password'));
    if (s?.role === 'admin') { session = s; start(); } else $('#admin-login-error').hidden = false;
  };
}

async function start() {
  $('#admin-login').hidden = true;
  $('#admin-main').hidden = false;
  await refreshFiles();
  openFile('journey.json');
}

wire();
if (session?.role === 'admin') start(); else $('#admin-login').hidden = false;
