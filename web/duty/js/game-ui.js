// In-level UI: HUD, team panel, map tasks and inbox, dispatch panel and decision dialogs.
import { t, tc, esc, getLang } from './i18n.js';
import { Game, fmtClock, isEmail } from './engine.js';
import { PlantMap, typeIcon } from './map.js';
import { openModal, closeModal, toast } from './ui-common.js';

const $ = (sel) => document.querySelector(sel);
const FINAL = ['done', 'failed', 'expired'];

export class LevelSession {
  constructor(level, content, onEnd, { bestStars = 0 } = {}) {
    this.content = content;
    this.level = level;
    this.onEnd = onEnd;
    this.bestStars = bestStars;
    this.tab = 'tasks';
    this.game = new Game(level, content);
    this.selected = null;
    this.picked = new Set();
    this.lastStats = { ...this.game.stats };
    this.skills = content.team.skills;
    this.map = new PlantMap($('#plant-map'), content.locations, (id) => this.select(id));
    this.bind();
    this.renderAll();
    this.showBriefing();
  }

  bind() {
    const g = this.game;
    g.on('spawn', (ev) => {
      // Emails wait in the inbox; map tasks open in the side panel.
      if (isEmail(ev.def)) toast(`📧 ${t('newEmail')}: ${this.sender(ev.def).name} · ${tc(ev.def.title)}`, 'mail');
      else {
        toast(`${typeIcon(ev.def.type)} ${tc(ev.def.title)}`, ev.def.type === 'incident' ? 'bad' : '');
        if (!this.selected) this.select(ev.id);
      }
      this.renderFeed();
    });
    g.on('change', () => { this.renderFeed(); this.renderDetail(); });
    g.on('expire', (ev) => {
      toast(`⌛ ${t(isEmail(ev.def) ? 'emailExpired' : 'expired')}: ${tc(ev.def.title)}`, 'bad');
      this.renderFeed(); this.renderDetail();
    });
    // No pop-up on arrival: the marker flashes yellow and waits until the player opens it.
    g.on('decision', (ev) => {
      toast(`⚠️ ${t('attention')}: ${tc(ev.def.title)}. ${t('attentionHint')} ${t('decisionDue', { min: Math.ceil(ev.decideBy - this.game.clock) })}`, 'warn');
      this.renderFeed(); this.renderAttention();
      if (this.selected === ev.id) this.renderDetail();
    });
    g.on('decisionMissed', ({ ev, xp, trust }) => {
      const loss = [xp && `${xp} XP`, trust && `${Math.round(trust)} ${t('trust')}`].filter(Boolean).join(', ');
      toast(`⌛ ${t('decisionMissed')}: ${tc(ev.def.title)}. ${t('decisionMissedNote', { loss })}`, 'bad');
      this.renderStats();
    });
    g.on('resolve', ({ ev, ok, contact, missing }) => this.onResolve(ev, ok, contact, missing));
    g.on('followup', ({ def, cause }) => {
      // Decision and email follow-ups are shown in the feedback dialog; outcome follow-ups get a toast.
      if (cause?.status !== 'decision' && !isEmail(cause?.def)) toast(`${def.bonus ? '🎁 ' + t('bonusUnlocked') : '↪ ' + t('followupComing')}: ${tc(def.title)}`, def.bonus ? 'good' : 'bad');
    });
    g.on('absent', (s) => toast(`🤒 ${tc(s.name)}: ${t('absent')}`, 'bad'));
    g.on('back', (s) => toast(`👋 ${tc(s.name)}: ${t('idle')}`));
    g.on('end', (r) => this.showReport(r));

    this.speedBtns = [...document.querySelectorAll('.speed button')];
    this.speedBtns.forEach((b) => { b.onclick = () => this.setSpeed(Number(b.dataset.speed)); });
    $('#end-day').onclick = () => g.finish();
    $('#hud-attention').onclick = () => {
      const ev = this.game.events.find((e) => e.status === 'decision');
      if (ev) this.select(ev.id);
    };
    $('#hud-mail').onclick = () => {
      this.setTab('inbox');
      const ev = this.game.events.filter((e) => isEmail(e.def) && e.status === 'open').sort((a, b) => a.deadline - b.deadline)[0];
      if (ev) this.showEmail(ev);
    };
    document.querySelectorAll('.feed-tabs [data-tab]').forEach((b) => { b.onclick = () => this.setTab(b.dataset.tab); });
    $('#quit-level').onclick = () => { this.stop(); this.onEnd(null); };
    this.keyHandler = (e) => {
      if (!$('#modal').hidden || e.target.tagName === 'INPUT') return;
      if (e.code === 'Space') { e.preventDefault(); this.setSpeed(g.paused ? (this.lastSpeed || 1) : 0); }
      if (['Digit1', 'Digit2', 'Digit3'].includes(e.code)) this.setSpeed([1, 2, 4][Number(e.code.slice(-1)) - 1]);
    };
    document.addEventListener('keydown', this.keyHandler);
  }

  start() {
    this.setSpeed(1);
    let last = performance.now();
    const loop = (now) => {
      if (this.stopped) return;
      this.game.tick((now - last) / 1000);
      last = now;
      this.frame();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  stop() { this.stopped = true; document.removeEventListener('keydown', this.keyHandler); }

  setSpeed(s) {
    const g = this.game;
    if (g.over) return;
    if (s === 0) g.paused = true; else { g.paused = false; g.speed = s; this.lastSpeed = s; }
    this.speedBtns.forEach((b) => b.classList.toggle('active', Number(b.dataset.speed) === (g.paused ? 0 : g.speed)));
  }

  // Light per-frame refresh. Heavier panels re-render only on events or every few frames.
  frame() {
    const g = this.game;
    $('#hud-clock').textContent = fmtClock(g.clock);
    this.map.update(g);
    this.tick = (this.tick || 0) + 1;
    if (this.tick % 15 === 0) { this.renderStats(); this.renderStaff(); this.renderFeedTimes(); if (this.selected) this.renderDetailLive(); }
  }

  renderAll() {
    $('#hud-title').textContent = tc(this.level.title);
    $('#hud-clock').textContent = fmtClock(this.game.clock);
    $('#hud-end').textContent = `→ ${this.level.end}`;
    this.renderStats(); this.renderStaff(); this.renderFeed(); this.renderDetail(); this.renderAttention(); this.setTab(this.tab); this.map.relabel();
  }

  // Side panel tabs: map tasks (send people) and the inbox (answer emails).
  setTab(tab) {
    this.tab = tab;
    document.querySelectorAll('.feed-tabs [data-tab]').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tab);
      b.setAttribute('aria-selected', String(b.dataset.tab === tab));
    });
    $('#feed').hidden = tab !== 'tasks';
    $('#inbox').hidden = tab !== 'inbox';
  }

  // Tab counters and the HUD mail button.
  renderCounts() {
    const evs = this.game.events;
    const tasks = evs.filter((e) => !isEmail(e.def) && !FINAL.includes(e.status)).length;
    const unread = evs.filter((e) => isEmail(e.def) && e.status === 'open').length;
    $('#count-tasks').textContent = tasks || '';
    $('#count-inbox').textContent = unread || '';
    $('#count-inbox').classList.toggle('hot', unread > 0);
    const b = $('#hud-mail');
    b.hidden = !unread;
    b.textContent = `📧 ${unread} · ${t('unansweredMail')}`;
  }

  // Who sent an email: a team member, a contact, or a plain name.
  sender(def) {
    const f = def.from;
    if (typeof f === 'string') {
      const m = this.content.team.members.find((x) => x.id === f);
      if (m) return { name: tc(m.name), role: tc(m.role), initials: m.initials, color: m.color };
      const c = this.content.contacts.contacts.find((x) => x.id === f);
      if (c) return { name: c.name, role: tc(c.role), initials: c.initials, color: '#2f6f5a' };
    }
    return { name: tc(f) || '?', role: '', initials: '@', color: '#6b6b6b' };
  }

  // HUD button that counts teams waiting for a decision and opens the first one.
  renderAttention() {
    const n = this.game.events.filter((e) => e.status === 'decision').length;
    const b = $('#hud-attention');
    b.hidden = !n;
    b.textContent = `⚠️ ${n} · ${t('pendingCalls')}`;
  }

  skill(id) { return this.skills.find((sk) => sk.id === id); }

  // "🔧5 Technical, 🤝3 People" for skills the team is missing.
  skillList(rows) { return rows.map((c) => `${this.skill(c.skill)?.icon}${c.need} ${tc(this.skill(c.skill)?.name)}`).join(', '); }

  renderStats() {
    const s = this.game.stats;
    const bar = (k, icon) => {
      const low = s[k] < 35;
      return `<div class="stat ${low ? 'low' : ''}" data-k="${k}" title="${t(k)}">${icon} <span class="bar"><i style="width:${s[k]}%"></i></span><b>${Math.round(s[k])}</b></div>`;
    };
    $('#hud-stats').innerHTML = bar('trust', '🤝') + bar('reputation', '🏭')
      + `<div class="stat" data-k="budget" title="${t('budget')}">💶 <b>€${s.budget.toLocaleString()}</b></div>`
      + `<div class="stat" data-k="xp" title="XP">⚡ <b>${s.xp}</b> XP</div>`;
    for (const k of ['trust', 'reputation', 'budget', 'xp']) {
      if (this.lastStats[k] !== s[k]) $(`#hud-stats [data-k="${k}"]`)?.classList.add('bump');
    }
    this.lastStats = { ...s };
  }

  skillChips(skills, only) {
    return this.skills.filter((sk) => (only ? only[sk.id] : skills[sk.id]))
      .map((sk) => `<span title="${esc(tc(sk.name))}">${sk.icon}${only ? only[sk.id] : skills[sk.id]}</span>`).join('');
  }

  // Only the skills this event needs, so the pick list stays readable.
  // A green chip means this person alone has the level the task needs.
  relevantSkills(s, d) {
    const needs = d.needs?.skills || {};
    return Object.keys(needs).map((k) => this.skill(k)).filter(Boolean).map((sk) => {
      const have = s.skills[sk.id] || 0;
      return `<span class="sk ${have >= needs[sk.id] ? 'meets' : 'short'}" title="${esc(tc(sk.name))}">${sk.icon}${have}</span>`;
    }).join(' ');
  }

  renderStaff() {
    $('#staff-list').innerHTML = this.game.staff.map((s) => {
      const busy = !this.game.isAvailable(s);
      const ev = s.eventId ? this.game.event(s.eventId) : null;
      const where = ev ? ` · ${esc(tc(ev.def.title))}` : '';
      return `<li class="staff ${busy ? 'busy' : ''} ${s.status}">
        <span class="avatar" style="background:${s.color}">${s.isLeader ? '★' : s.initials}</span>
        <span class="staff-name">${esc(tc(s.name))}</span>
        <span class="staff-sub">${t(s.status)}${where}</span>
        <span class="skills">${this.skillChips(s.skills)}</span>
        <span class="energy ${s.energy < 30 ? 'low' : ''}" title="${t('energy')} ${Math.round(s.energy)}%"><i style="width:${s.energy}%"></i></span>
      </li>`;
    }).join('');
  }

  statusLabel(ev) {
    return t({ open: 'statusOpen', enroute: 'statusEnroute', onsite: 'statusOnsite', decision: 'statusDecision', done: 'statusDone', failed: 'statusFailed', expired: 'statusExpired' }[ev.status]);
  }

  renderFeed() {
    const byState = (a, b) => (FINAL.includes(a.status) - FINAL.includes(b.status)) || b.spawnAt - a.spawnAt;
    const evs = this.game.events.filter((e) => !isEmail(e.def)).sort(byState);
    const mails = this.game.events.filter((e) => isEmail(e.def)).sort(byState);
    $('#inbox').innerHTML = mails.length ? mails.map((ev) => {
      const mark = { open: '✉️', done: '✅', failed: '❌', expired: '⌛' }[ev.status];
      return `<li class="mail st-${ev.status}" data-mail="${ev.id}">
        <span>${mark}</span>
        <span>${this.chainTag(ev.def)}<b>${esc(tc(ev.def.title))}</b><br><span class="small">${esc(this.sender(ev.def).name)}</span> · <span class="time" data-time="${ev.id}"></span></span>
      </li>`;
    }).join('') : `<li class="muted">${t('inboxEmpty')}</li>`;
    $('#inbox').querySelectorAll('li[data-mail]').forEach((li) => { li.onclick = () => this.showEmail(this.game.event(li.dataset.mail)); });
    this.renderCounts();
    $('#feed').innerHTML = evs.length ? evs.map((ev) => `
      <li class="st-${ev.status} ${this.selected === ev.id ? 'selected' : ''}" data-id="${ev.id}" ${ev.status === 'decision' ? `title="${esc(t('attentionHint'))}"` : ''}>
        <span>${typeIcon(ev.def.type)}</span>
        <span>${this.chainTag(ev.def)}<b>${esc(tc(ev.def.title))}</b><br><span class="time" data-time="${ev.id}"></span> · ${this.statusLabel(ev)}</span>
      </li>`).join('') : `<li class="muted">${t('noEvents')}</li>`;
    $('#feed').querySelectorAll('li[data-id]').forEach((li) => { li.onclick = () => this.select(li.dataset.id); });
    this.renderFeedTimes();
  }

  // Small label for events that a previous choice or outcome unlocked.
  chainTag(d) {
    if (!this.level.followups?.includes(d)) return '';
    return d.bonus ? `<span class="chip bonus">🎁 ${t('bonus')}</span> ` : `<span class="chip follow">↪ ${t('followup')}</span> `;
  }

  renderFeedTimes() {
    const g = this.game;
    document.querySelectorAll('[data-time]').forEach((n) => {
      const ev = g.event(n.dataset.time);
      if (ev.status === 'open') n.textContent = `⏳ ${Math.max(0, Math.ceil(ev.deadline - g.clock))} ${t('min')}${isEmail(ev.def) ? ` ${t('toReply')}` : ''}`;
      else if (ev.status === 'decision') n.textContent = `⏳ ${Math.max(0, Math.ceil(ev.decideBy - g.clock))} ${t('min')} ${t('decideIn')}`;
      else if (ev.status === 'enroute') n.textContent = `🚶 ${Math.max(0, Math.ceil(ev.arriveAt - g.clock))} ${t('min')}`;
      else if (ev.status === 'onsite') n.textContent = `🛠 ${Math.max(0, Math.ceil(ev.finishAt - g.clock))} ${t('min')}`;
      else n.textContent = fmtClock(ev.spawnAt);
    });
  }

  select(id) {
    const target = id && this.game.event(id);
    if (target && isEmail(target.def)) { this.showEmail(target); return; }
    this.selected = id;
    this.picked = new Set();
    this.map.selected = id;
    this.renderFeed();
    this.renderDetail();
    // Opening a flashing marker (or its feed item) brings up the decision.
    const ev = id && this.game.event(id);
    if (ev?.status === 'decision') this.showDecision(ev);
  }

  renderDetail() {
    const box = $('#event-detail');
    const ev = this.selected && this.game.event(this.selected);
    if (!ev) { box.hidden = true; return; }
    this.detailStatus = ev.status;
    const d = ev.def;
    const loc = this.game.locs[d.location];
    box.hidden = false;
    const lead = d.leader === 'required' ? `<span class="chip lead">${t('leaderRequired')}</span>`
      : d.leader === 'preferred' ? `<span class="chip lead">${t('leaderPreferred')}</span>` : '';
    const { min, max } = this.game.limits(d);
    const needs = `<span class="chip">👥 ${min === max ? min : `${min}–${max}`} ${t('people')}</span>${this.skillChips({}, d.needs?.skills || {}).replace(/<span/g, '<span class="chip"')}`;
    let body = '';
    if (ev.status === 'open') {
      const rows = this.game.staff.map((s) => {
        const avail = this.game.isAvailable(s);
        const eta = Math.ceil(this.game.travelTime(s, loc));
        return `<li><label class="${avail ? '' : 'busy'}">
          <input type="checkbox" value="${s.id}" ${avail ? '' : 'disabled'} ${this.picked.has(s.id) ? 'checked' : ''}>
          <span class="avatar" style="width:26px;height:26px;font-size:.65rem;background:${s.color}">${s.isLeader ? '★' : s.initials}</span>
          <span style="flex:1">${esc(tc(s.name))} <span class="muted">${this.relevantSkills(s, d)}</span></span>
          <span class="muted small">${avail ? `🚶${eta}′` : t(s.status)}</span></label></li>`;
      }).join('');
      body = `<p class="small">${t('selectStaff')}</p><ul class="pick-list">${rows}</ul>
        <ul class="req-list" id="req-list" aria-label="${esc(t('requirements'))}"></ul>
        <div class="small">${t('chance')}: <b id="chance-val"></b></div><div class="chance-bar"><i id="chance-bar"></i></div>
        <p class="muted small" id="send-hint" aria-live="polite"></p>
        <button class="btn primary" id="send-btn">${t('send')}</button>`;
    } else {
      const team = ev.team.map((id) => this.game.member(id)).map((s) => `<span class="avatar" style="width:26px;height:26px;font-size:.65rem;background:${s.color}">${s.isLeader ? '★' : s.initials}</span>`).join('');
      body = `<p><b>${this.statusLabel(ev)}</b></p><div style="display:flex;gap:.3rem">${team}</div>`;
      if (ev.missing?.length && !FINAL.includes(ev.status)) body += `<p class="small warn-text">⚠️ ${t('sentMissing')} (${esc(this.skillList(ev.missing))})</p>`;
      if (ev.status === 'decision') {
        body += `<div class="attention-box"><p class="small">⚠️ ${t('teamWaiting')} <b class="due" data-time="${ev.id}"></b></p>
          <button class="btn primary" id="decide-btn">${t('decision')}</button></div>`;
      }
    }
    box.innerHTML = `<div class="ev-head"><div><span class="tag">${typeIcon(d.type)} ${esc(tc(this.content.policies.topics[d.topic]))}</span>
        <h3>${esc(tc(d.title))}</h3><div class="ev-loc">📍 ${esc(tc(loc.name))}</div></div>
        <button class="btn ghost icon" id="close-detail" aria-label="Close">✕</button></div>
      ${this.chainTag(d) ? `<p class="small chain-note">${this.chainTag(d)}${t(d.bonus ? 'bonusNote' : 'followupNote')}</p>` : ''}
      ${d.challenge ? `<p class="small chain-note">🔥 ${t(d.reopened ? 'majorAgain' : 'majorNote')}</p>` : ''}
      <p class="small">${esc(tc(d.text))}</p>
      <div class="ev-needs">${lead}${needs}<span class="chip">⏱ ${d.duration} ${t('min')}</span></div>${body}`;
    $('#close-detail').onclick = () => this.select(null);
    box.querySelectorAll('.pick-list input').forEach((cb) => {
      cb.onchange = () => { cb.checked ? this.picked.add(cb.value) : this.picked.delete(cb.value); this.renderChance(); };
    });
    const send = $('#send-btn');
    if (send) send.onclick = () => { if (this.game.dispatch(ev.id, [...this.picked])) { this.picked = new Set(); this.renderStaff(); } };
    const decide = $('#decide-btn');
    if (decide) decide.onclick = () => this.showDecision(ev);
    this.renderChance();
    this.renderFeedTimes();
  }

  // Refresh only what changes over time, so checkboxes keep focus.
  renderDetailLive() {
    const ev = this.game.event(this.selected);
    if (!ev) return;
    if (this.detailStatus !== ev.status) { this.renderDetail(); return; }
    if (ev.status === 'open') {
      // A team member may have become free or busy since the panel was drawn.
      const inputs = [...document.querySelectorAll('.pick-list input')];
      const stale = inputs.some((cb) => cb.closest('label').classList.contains('busy') === this.game.isAvailable(this.game.member(cb.value)));
      if (stale) this.renderDetail();
    }
  }

  // Updates the requirement checklist, the success chance and the send button as people are picked.
  renderChance() {
    const ev = this.selected && this.game.event(this.selected);
    if (!ev || ev.status !== 'open' || !$('#send-btn')) return;
    const g = this.game;
    const ids = [...this.picked];
    const { min, max } = g.limits(ev.def);
    const cov = g.coverage(ev.def, ids);
    const missing = cov.filter((c) => !c.ok);

    // Once the team is full, the other checkboxes lock so nobody extra can be sent.
    document.querySelectorAll('.pick-list input').forEach((cb) => {
      const avail = g.isAvailable(g.member(cb.value));
      const full = ids.length >= max && !cb.checked;
      cb.disabled = !avail || full;
      cb.closest('label').classList.toggle('full', avail && full);
      cb.closest('label').title = avail && full ? t('tooMany', { max }) : '';
    });

    const countOk = ids.length >= min && ids.length <= max;
    $('#req-list').innerHTML = `<li class="${countOk ? 'ok' : ids.length ? 'bad' : ''}">
        <span>👥 ${t('headcount')}</span><b>${ids.length} / ${min === max ? min : `${min}–${max}`}</b></li>`
      + cov.map((c) => {
        const sk = this.skill(c.skill);
        const who = c.ok ? t('coveredBy', { name: tc(g.member(c.by).name) }) : t('notCovered');
        return `<li class="${c.ok ? 'ok' : ids.length ? 'bad' : ''}"><span>${sk?.icon} ${esc(tc(sk?.name))} ${c.need}+</span><b>${esc(who)}</b></li>`;
      }).join('');

    const c = g.chance(ev.def, ids);
    $('#chance-val').textContent = !ids.length ? '–' : missing.length ? `0% · ${t('willFail')}` : `${Math.round(c * 100)}%`;
    $('#chance-bar').style.width = `${ids.length ? c * 100 : 0}%`;
    const can = g.canSend(ev, ids);
    $('#send-btn').disabled = !can.ok;
    const hint = $('#send-hint');
    hint.classList.toggle('warn-text', !!(can.ok && missing.length) || can.reason === 'tooMany');
    hint.textContent = can.reason ? t(can.reason, { min, max })
      : missing.length ? t('missingSkills', { skills: this.skillList(missing) }) : '';
  }

  // Opened by the player from the flashing marker, the feed or the HUD button.
  // The clock stops while the dialog is open and resumes at the same speed afterwards.
  showDecision(ev) {
    if (ev.def.challenge) return this.showCase(ev);
    const d = ev.def.decision;
    const g = this.game;
    if (!$('#modal').hidden) return;
    this.resumeSpeed = g.paused ? 0 : g.speed;
    this.setSpeed(0);
    const loc = g.locs[ev.def.location];
    openModal(`<span class="tag">${typeIcon(ev.def.type)} ${t('decision')} · 📍 ${esc(tc(loc.name))}</span>
      <h2>${esc(tc(ev.def.title))}</h2><p>${esc(tc(d.prompt))}</p>
      <div class="options">${d.options.map((o, i) => `<button class="option" data-i="${i}">${esc(tc(o.text))}</button>`).join('')}</div>
      <div class="modal-actions"><button class="btn ghost small" id="later">${t('later')}</button></div>`, (card) => {
      card.querySelectorAll('.option').forEach((b) => { b.onclick = () => this.answer(ev, Number(b.dataset.i)); });
      card.querySelector('#later').onclick = () => { closeModal(); this.resume(); };
    });
  }

  resume() { this.setSpeed(this.resumeSpeed ?? 1); }

  // Major conflict: the case from the open challenges (who said what, the goal, the moves) inside the shift.
  // The clock stops. The verdict is saved with the challenges too; its stars decide how the conflict ends here.
  async showCase(ev) {
    const g = this.game;
    if (!$('#modal').hidden) return;
    this.resumeSpeed = g.paused ? 0 : g.speed;
    this.setSpeed(0);
    const url = `/api/challenges/${encodeURIComponent(ev.def.challenge)}`;
    const call = async (method, path, body) => {
      const res = await fetch(path, { method, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || res.statusText);
      return data;
    };
    const later = (card) => { card.querySelector('#later').onclick = () => { closeModal(); this.resume(); }; };
    openModal(`<p>${t('caseLoading')}</p><div class="modal-actions"><button class="btn ghost small" id="later">${t('later')}</button></div>`, later);
    let c;
    try { c = await call('GET', url); } catch (err) {
      openModal(`<p class="warn-text">${esc(err.message)}</p><div class="modal-actions"><button class="btn ghost small" id="later">${t('close')}</button></div>`, later);
      return;
    }
    if ($('#modal').hidden) return; // closed with "Decide later" while loading
    const started = Date.now();
    const chosen = new Set();
    const loc = g.locs[ev.def.location];
    openModal(`<span class="tag">🔥 ${t('majorConflict')} · 📍 ${esc(tc(loc.name))}</span>
      <h2>${esc(c.icon)} ${esc(tc(c.title))}</h2>
      <div class="case-scenario">${c.scenario.map((line) => `<p><b>${esc(line.from.name)}</b> <span class="muted small">· ${esc(tc(line.from.role))}</span><br>${esc(tc(line.text))}</p>`).join('')}</div>
      <p class="case-goal">🎯 ${esc(tc(c.objective))}</p>
      <h3>${t('caseMoves', { n: c.limits.actions })} <span class="muted small" id="case-count"></span></h3>
      <div class="options">${c.actions.map((a) => `<button class="option" data-id="${esc(a.id)}" aria-pressed="false">${esc(tc(a.text))}</button>`).join('')}</div>
      <p class="small warn-text" id="case-msg" aria-live="polite"></p>
      <div class="modal-actions"><button class="btn ghost small" id="later">${t('later')}</button>
        <button class="btn primary" id="case-go">${t('caseSettle')}</button></div>`, (card) => {
      later(card);
      const msg = card.querySelector('#case-msg');
      const count = card.querySelector('#case-count');
      const paint = () => { count.textContent = `${chosen.size}/${c.limits.actions}`; };
      paint();
      card.querySelectorAll('.option').forEach((b) => { b.onclick = () => {
        const id = b.dataset.id;
        if (chosen.has(id)) chosen.delete(id);
        else if (chosen.size >= c.limits.actions) { msg.textContent = t('caseFull', { n: c.limits.actions }); return; }
        else chosen.add(id);
        b.classList.toggle('selected', chosen.has(id));
        b.setAttribute('aria-pressed', String(chosen.has(id)));
        msg.textContent = '';
        paint();
      }; });
      card.querySelector('#case-go').onclick = async (e) => {
        if (!chosen.size) { msg.textContent = t('casePick'); return; }
        e.target.disabled = true;
        try {
          const r = await call('POST', `${url}/submit`, { pins: [], actions: [...chosen], plan: '',
            seconds: Math.round((Date.now() - started) / 1000), language: getLang() });
          this.showCaseResult(ev, r);
        } catch (err) { msg.textContent = err.message; e.target.disabled = false; }
      };
    });
  }

  showCaseResult(ev, r) {
    const res = this.game.settleCase(ev.id, r.stars);
    const good = r.stars >= 2;
    openModal(`<span class="tag">🔥 ${t('majorConflict')}</span>
      <div class="feedback ${good ? 'good' : 'bad'}"><b>${'★'.repeat(r.stars)}${'☆'.repeat(3 - r.stars)} · ${t(good ? 'caseSettled' : 'caseNotSettled')}</b><br>
        ${r.met}/${r.total} ${t('caseMet')}</div>
      <ul class="case-result">${r.criteria.map((k) => `<li class="${k.met ? 'ok' : 'bad'}">${k.met ? '✅' : '❌'} <b>${esc(tc(k.title))}</b>${k.met ? '' : `<br><span class="small">${esc(tc(k.good))}</span>`}</li>`).join('')}</ul>
      ${r.moves.filter((m) => m.bad).map((m) => `<div class="feedback bad"><b>⚠️ ${esc(tc(m.text))}</b><br>${esc(tc(m.feedback))}</div>`).join('')}
      ${res?.next.length ? `<div class="feedback bad chain"><b>↪ ${t('followupComing')}</b><br>${t('caseReopens')}</div>` : ''}
      <p class="muted small">${t('caseSaved')}</p>
      <div class="modal-actions"><button class="btn primary" id="cont">${t('continue')}</button></div>`, (card) => {
      card.querySelector('#cont').onclick = () => { closeModal(); this.resume(); };
    });
    this.renderStats(); this.renderAttention(); this.renderFeed();
  }

  // Email quests open as a letter with reply options. The clock stops while it is open.
  // An answered or missed email opens read-only, with the right reply marked.
  showEmail(ev) {
    if (!ev || !$('#modal').hidden) return;
    const g = this.game;
    const d = ev.def;
    const s = this.sender(d);
    const open = ev.status === 'open';
    this.resumeSpeed = g.paused ? 0 : g.speed;
    this.setSpeed(0);
    const options = d.decision.options.map((o, i) => {
      if (open) return `<button class="option" data-i="${i}">${esc(tc(o.text))}</button>`;
      const mine = ev.choice === i;
      return `<div class="option static ${o.correct ? 'right' : mine ? 'wrong' : ''}">${o.correct ? '✅ ' : mine ? '❌ ' : ''}${esc(tc(o.text))}${mine ? ` <span class="muted small">(${t('yourReply')})</span>` : ''}</div>`;
    }).join('');
    const chosen = ev.choice != null ? d.decision.options[ev.choice] : null;
    openModal(`<span class="tag">📧 ${t('email')} · ${esc(tc(this.content.policies.topics[d.topic]))}</span>
      <div class="mail-view">
        <div class="mail-head"><span class="avatar" style="background:${s.color}">${esc(s.initials)}</span>
          <div><b>${esc(s.name)}</b>${s.role ? ` <span class="muted small">· ${esc(s.role)}</span>` : ''}<br>
          <span class="muted small">${t('mailTo')} · ${fmtClock(ev.spawnAt)}</span></div></div>
        <h2>${this.chainTag(d)}${esc(tc(d.title))}</h2>
        <p class="mail-body">${esc(tc(d.text))}</p>
        ${d.attachment ? `<p class="mail-attach small">📎 ${esc(d.attachment)}</p>` : ''}
      </div>
      <h3>${esc(tc(d.decision.prompt))}</h3>
      ${open ? `<p class="small warn-text">⏳ ${t('replyWithin', { min: Math.max(0, Math.ceil(ev.deadline - g.clock)) })}</p>` : ''}
      ${ev.status === 'expired' ? `<p class="small warn-text">⌛ ${t('emailExpired')}</p>` : ''}
      <div class="options">${options}</div>
      ${chosen ? `<div class="feedback ${chosen.correct ? 'good' : 'bad'}">${esc(tc(chosen.feedback))}</div>` : ''}
      <div class="modal-actions"><button class="btn ${open ? 'ghost small' : 'primary'}" id="later">${t(open ? 'later' : 'close')}</button></div>`, (card) => {
      card.querySelectorAll('button.option').forEach((b) => { b.onclick = () => this.replyEmail(ev, Number(b.dataset.i)); });
      card.querySelector('#later').onclick = () => { closeModal(); this.resume(); };
    });
  }

  replyEmail(ev, i) {
    const res = this.game.reply(ev.id, i);
    if (!res) return;
    this.showFeedback(res, `📧 ${t('replySent')}`);
    this.renderStats();
    this.renderFeed();
  }

  answer(ev, i) {
    const res = this.game.decide(ev.id, i);
    if (!res) return;
    this.showFeedback(res);
    this.renderStats();
    this.renderAttention();
  }

  // Result of a decision or an email reply: why it was right or wrong, what it unlocked, the rule learned.
  showFeedback(res, note = '') {
    const pol = this.content.policies.policies.find((p) => p.id === res.policy);
    openModal(`${note ? `<span class="tag">${note}</span>` : ''}<div class="feedback ${res.option.correct ? 'good' : 'bad'}">
        <b>${res.option.correct ? '✅ ' + t('correct') : '⚠️ ' + t('wrong')}</b><br>${esc(tc(res.option.feedback))}</div>
      ${res.next.map((n) => `<div class="feedback ${n.bonus ? 'good' : 'bad'} chain"><b>${n.bonus ? '🎁 ' + t('bonusUnlocked') : '↪ ' + t('followupComing')}</b><br>${esc(tc(n.title))}</div>`).join('')}
      ${pol ? `<div class="policy-card"><span class="tag">📘 ${t('policyLearned')}</span><h3>${esc(tc(pol.title))}</h3><p class="small">${esc(tc(pol.text))}</p></div>` : ''}
      <div class="modal-actions"><button class="btn primary" id="cont">${t('continue')}</button></div>`, (card) => {
      card.querySelector('#cont').onclick = () => { closeModal(); this.resume(); };
    });
  }

  onResolve(ev, ok, contact, missing = []) {
    const why = !ok && missing.length ? ` (${t('lackedSkills')} ${this.skillList(missing)})` : '';
    toast(`${ok ? '✅ ' + t('success') : '❌ ' + t('failed')}: ${tc(ev.def.title)}${why}`, ok ? '' : 'bad');
    if (contact) {
      const c = this.content.contacts.contacts.find((x) => x.id === contact.id);
      if (c) toast(contact.met ? `🤝 ${t('contactMet')}: ${c.name} — ${tc(c.role)}` : `ℹ️ ${t('contactMissed', { name: c.name })}`, contact.met ? '' : 'bad');
    }
    this.renderFeed(); this.renderDetail(); this.renderStats(); this.renderStaff(); this.renderAttention();
  }

  showBriefing() {
    openModal(`<span class="tag">${t('tutorial')}</span><h2>${esc(tc(this.level.title))}</h2>
      <p>${esc(tc(this.level.intro))}</p>
      <ol class="small">${t('howTo').map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
      <p class="muted small">🕗 ${this.level.start}–${this.level.end} · ⌨️ Space = ${t('pause')}, 1/2/3 = speed</p>
      <div class="modal-actions"><button class="btn ghost" id="brief-back">← ${t('back')}</button>
        <button class="btn primary" id="go">${t('start')}</button></div>`, (card) => {
      // Back (or Esc) returns to the level list without starting the shift.
      const back = () => { card.onkeydown = null; closeModal(); this.stop(); this.onEnd(null); };
      card.querySelector('#brief-back').onclick = back;
      card.onkeydown = (e) => { if (e.key === 'Escape') back(); };
      card.querySelector('#go').onclick = () => { card.onkeydown = null; closeModal(); this.start(); };
    });
  }

  showReport(r) {
    this.stop();
    this.setSpeed(0);
    const stars = [0, 1, 2].map((i) => `<span class="${i < r.stars ? '' : 'off'}">★</span>`).join('');
    const contacts = r.contacts.map((id) => this.content.contacts.contacts.find((c) => c.id === id)).filter(Boolean);
    const policies = r.policies.map((id) => this.content.policies.policies.find((p) => p.id === id)).filter(Boolean);
    // With 2 stars as the best result, a short quiz can earn the third star without replaying.
    const best = Math.max(this.bestStars, r.stars);
    const quiz = best === 2;
    const badge = r.stars > 0 && this.level.badge ? `<p class="center-text">🏅 ${t('badgeEarned')}: <b>${this.level.badge.icon} ${esc(tc(this.level.badge.name))}</b></p>` : '';
    openModal(`<h2>${t('reportTitle')} — ${esc(tc(this.level.title))}</h2>
      <div class="big-stars">${stars}</div>${badge}
      <div class="report-grid">
        <div><b>${r.xp}</b>XP</div>
        <div><b>${r.handled}/${r.total}</b>${t('handled')}</div>
        <div><b>${r.decisionsRight}/${r.decisionsTotal}</b>${t('decisionsRight')}</div>
        <div><b>${Math.round(r.stats.trust)}</b>${t('trust')}</div>
        <div><b>${Math.round(r.stats.reputation)}</b>${t('reputation')}</div>
        <div><b>€${r.stats.budget.toLocaleString()}</b>${t('budget')}</div>
      </div>
      ${r.emailsTotal ? `<p class="center-text small">📧 ${t('emailsAnswered')}: <b>${r.emailsRight}/${r.emailsTotal}</b></p>` : ''}
      ${r.bonusTotal ? `<p class="center-text small">🎁 ${t('bonusFound')}: <b>${r.bonusFound}/${r.bonusTotal}</b>${r.bonusFound < r.bonusTotal ? ` · <span class="muted">${t('bonusHint')}</span>` : ''}</p>` : ''}
      <h3>🤝 ${t('newContacts')} (${contacts.length})</h3>
      <p class="small">${contacts.map((c) => `${esc(c.name)} — ${esc(tc(c.role))}`).join('<br>') || '–'}</p>
      <h3>📘 ${t('newPolicies')} (${policies.length})</h3>
      <p class="small">${policies.map((p) => esc(tc(p.title))).join(' · ') || '–'}</p>
      ${quiz ? `<div class="quiz-offer"><p class="small">🎓 ${t('quizOffer')}</p><button class="btn primary" id="quiz">${t('quizForStar')}</button></div>` : ''}
      ${best < 3 ? `<p class="center-text small muted">🎁 ${t('voucherHint')}</p>` : ''}
      <div class="modal-actions">
        <button class="btn ghost" id="again">${t('tryAgain')}</button>
        <button class="btn ${quiz ? '' : 'primary'}" id="back">${t('toJourney')}</button>
      </div>
      <p class="duck-note">🦆 ${t('duckApproved')}</p>`, (card) => {
      card.querySelector('#again').onclick = () => { closeModal(); this.onEnd(r, 'again'); };
      card.querySelector('#back').onclick = () => { closeModal(); this.onEnd(r, 'journey'); };
      card.querySelector('#quiz')?.addEventListener('click', () => { closeModal(); this.onEnd(r, 'quiz'); });
    });
  }
}
