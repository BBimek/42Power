// Game simulation: clock, staff movement, event lifecycle and scoring.
// The engine knows nothing about the DOM; the UI listens to emitted events.

export const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
export const fmtClock = (min) => {
  const m = Math.floor(min);
  return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

const DECISION_XP = 15;
// A team on site works while the marker flashes. The player has at least this many
// game minutes to answer; after that the question counts as missed.
const MIN_DECISION_TIME = 15;
const MISSED_DECISION = { xp: -15, trust: -5 };
// Major conflicts ("challenge" in the event) are settled with an open-challenge case: stars decide the result.
const CASE_EFFECTS = { 3: { trust: 8, reputation: 4 }, 2: { trust: 3 }, 1: { trust: -8 }, 0: { trust: -8, reputation: -3 } };
const REOPEN_DELAY = 30;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Two kinds of quests: dispatch quests on the map (send people) and email quests
// in the inbox (answer the dilemma, nobody is sent).
export const isEmail = (def) => def?.type === 'email';

export class Game {
  constructor(level, content) {
    this.level = level;
    this.content = content;
    this.listeners = {};
    const map = content.locations;
    this.locs = Object.fromEntries(map.locations.map((l) => [l.id, l]));
    this.home = this.locs[map.home];
    this.walkSpeed = map.walkSpeed || 28; // map units per game minute
    this.clock = toMin(level.start);
    this.end = toMin(level.end);
    this.speed = 1;
    this.paused = true;
    this.over = false;
    this.stats = { trust: 50, reputation: 50, budget: 0, xp: 0, ...level.stats };
    this.startStats = { ...this.stats };
    this.queue = level.events.map((def) => ({ def, at: toMin(def.at) })).sort((a, b) => a.at - b.at);
    this.events = []; // spawned event instances
    // Follow-ups are not scheduled. A decision or an outcome triggers them with "next".
    this.followups = Object.fromEntries((level.followups || []).map((f) => [f.id, f]));
    this.triggered = new Set();
    this.learned = { policies: new Set(), contacts: new Set() };
    this.decisionsRight = 0;
    const leader = { ...content.team.leader, isLeader: true };
    const members = level.team.map((id) => content.team.members.find((m) => m.id === id)).filter(Boolean);
    this.staff = [leader, ...members].map((m, i) => ({
      ...m, skills: { ...m.skills }, energy: 100, status: 'idle', eventId: null, slot: i,
      x: this.home.x, y: this.home.y, from: null, to: null, departAt: 0, arriveAt: 0, absentUntil: 0,
    }));
  }

  on(name, fn) { (this.listeners[name] ||= []).push(fn); return this; }
  emit(name, data) { (this.listeners[name] || []).forEach((fn) => fn(data)); }

  member(id) { return this.staff.find((s) => s.id === id); }
  event(id) { return this.events.find((e) => e.id === id); }
  isAvailable(s) { return s.status === 'idle' || s.status === 'return'; }

  travelTime(from, loc) {
    const d = Math.hypot(loc.x - from.x, loc.y - from.y);
    return d < 5 ? 0 : Math.max(3, d / this.walkSpeed);
  }

  // How many people an event takes. "people" is the minimum; "maxPeople" defaults to one more.
  // Sending more than the maximum wastes company resources, so it is not allowed.
  limits(def) {
    const min = def.needs?.people || 1;
    return { min, max: Math.max(min, def.needs?.maxPeople ?? min + 1) };
  }

  // Skills do not add up: each needed skill must be covered by one person at that level.
  // Returns one row per needed skill with the best level in the team and who has it.
  coverage(def, ids) {
    const team = ids.map((id) => this.member(id)).filter(Boolean);
    const needs = def.needs?.skills || {};
    return Object.keys(needs).filter((k) => needs[k] > 0).map((k) => {
      const best = team.reduce((b, m) => ((m.skills[k] || 0) > (b?.skills[k] || 0) ? m : b), null);
      const level = best?.skills[k] || 0;
      return { skill: k, need: needs[k], level, ok: level >= needs[k], by: level ? best.id : null };
    });
  }

  skillsMet(def, ids) { return this.coverage(def, ids).every((c) => c.ok); }

  // Success chance for a team on an event, 0..1. Missing skills mean the mission fails.
  // With the right people the chance is high; tired people and wrong decisions lower it.
  chance(def, ids) {
    const team = ids.map((id) => this.member(id)).filter(Boolean);
    if (!team.length || !this.skillsMet(def, ids)) return 0;
    const fatigue = (m) => (m.energy < 25 ? 0.7 : m.energy < 50 ? 0.88 : 1);
    let c = 0.85 * Math.min(...team.map(fatigue));
    if (def.leader === 'preferred' && team.some((m) => m.isLeader)) c += 0.08;
    return clamp(c, 0.05, 0.97);
  }

  canSend(ev, ids) {
    if (ev.status !== 'open' || isEmail(ev.def)) return { ok: false };
    if (!ids.length) return { ok: false, reason: 'pickSomeone' };
    const { min, max } = this.limits(ev.def);
    if (ids.length > max) return { ok: false, reason: 'tooMany' };
    if (ids.length < min) return { ok: false, reason: 'needMore' };
    if (ev.def.leader === 'required' && !ids.includes('you')) return { ok: false, reason: 'needLeader' };
    return { ok: ids.every((id) => this.isAvailable(this.member(id))) };
  }

  dispatch(eventId, ids) {
    const ev = this.event(eventId);
    if (!ev || !this.canSend(ev, ids).ok) return false;
    const loc = this.locs[ev.def.location];
    let arrive = this.clock;
    ids.forEach((id) => {
      const s = this.member(id);
      const t = this.travelTime(s, loc);
      Object.assign(s, { status: 'travel', eventId, from: { x: s.x, y: s.y }, to: loc, departAt: this.clock, arriveAt: this.clock + t });
      arrive = Math.max(arrive, s.arriveAt);
    });
    Object.assign(ev, { status: 'enroute', team: ids, arriveAt: arrive, baseChance: this.chance(ev.def, ids),
      missing: this.coverage(ev.def, ids).filter((c) => !c.ok) });
    this.emit('change', ev);
    return true;
  }

  // Player answered the decision prompt of an event that is on site.
  decide(eventId, optionIndex) {
    const ev = this.event(eventId);
    const opt = ev?.def.decision?.options[optionIndex];
    if (!opt || ev.status !== 'decision') return null;
    ev.choice = optionIndex;
    ev.chanceMod = opt.correct ? 0.1 : -0.35;
    if (opt.correct) { this.decisionsRight++; this.stats.xp += DECISION_XP; }
    this.applyEffects(opt.effects);
    const next = this.trigger(opt.next, ev);
    const policy = ev.def.decision.policy;
    const isNew = policy && !this.learned.policies.has(policy);
    if (policy) this.learned.policies.add(policy);
    // The work started on arrival, so it keeps its original finish time.
    ev.status = 'onsite';
    this.emit('change', ev);
    return { option: opt, policy, isNew, next };
  }

  // Major conflict: the player worked the case (an open challenge) and got 0-3 stars.
  // 2+ stars settle it; fewer cost trust and the conflict comes back once later in the shift.
  settleCase(eventId, stars) {
    const ev = this.event(eventId);
    if (!ev?.def.challenge || ev.status !== 'decision') return null;
    ev.caseStars = stars;
    this.stats.xp += stars * DECISION_XP;
    if (stars >= 2) this.decisionsRight++;
    this.applyEffects(CASE_EFFECTS[stars] || CASE_EFFECTS[0]);
    let next = [];
    if (stars < 2 && !ev.def.reopened) {
      const again = { ...ev.def, id: `${ev.def.id}-again`, reopened: true, delay: REOPEN_DELAY };
      delete again.at;
      this.followups[again.id] = again;
      next = this.trigger(again.id, ev);
    }
    ev.status = 'onsite';
    this.emit('change', ev);
    return { stars, next };
  }

  // Email quests: the reply is the decision and decides the result at once.
  // A wrong reply counts as a failed quest, like a failed mission on the map.
  reply(eventId, optionIndex) {
    const ev = this.event(eventId);
    const opt = ev?.def.decision?.options[optionIndex];
    if (!opt || !isEmail(ev.def) || ev.status !== 'open') return null;
    const ok = !!opt.correct;
    ev.choice = optionIndex;
    ev.repliedAt = this.clock;
    if (ok) { this.decisionsRight++; this.stats.xp += DECISION_XP; }
    this.applyEffects(opt.effects);
    const policy = ev.def.decision.policy;
    const isNew = policy && !this.learned.policies.has(policy);
    if (policy) this.learned.policies.add(policy);
    ev.status = ok ? 'done' : 'failed';
    if (ok) this.applyEffects(ev.def.success);
    else { this.applyEffects(ev.def.failure); this.stats.xp += Math.round((ev.def.success?.xp || 0) * 0.25); }
    const next = [...this.trigger(opt.next, ev), ...this.trigger(ok ? ev.def.next?.success : ev.def.next?.failure, ev)];
    this.emit('change', ev);
    return { option: opt, policy, isNew, next, ok };
  }

  // No answer before the deadline: points are taken, the work counts as a wrong call,
  // and the team is released so nobody stays stuck on site.
  missDecision(ev) {
    ev.chanceMod = -0.35;
    ev.missedDecision = true;
    const before = { ...this.stats };
    this.applyEffects(MISSED_DECISION);
    this.stats.xp = Math.max(0, this.stats.xp);
    this.emit('decisionMissed', { ev, xp: this.stats.xp - before.xp, trust: this.stats.trust - before.trust });
    this.resolve(ev);
  }

  // Schedules follow-up events by id. Each one fires once, "delay" game minutes from now.
  trigger(ids, cause) {
    const out = [];
    for (const id of [].concat(ids || [])) {
      const def = this.followups[id];
      if (!def || this.triggered.has(id)) continue;
      this.triggered.add(id);
      const at = this.clock + (def.delay ?? 10);
      this.queue.push({ def, at, cause: cause?.id });
      out.push(def);
      this.emit('followup', { def, at, cause });
    }
    this.queue.sort((a, b) => a.at - b.at);
    return out;
  }

  applyEffects(fx = {}) {
    for (const k of ['trust', 'reputation']) if (fx[k]) this.stats[k] = clamp(this.stats[k] + fx[k], 0, 100);
    if (fx.budget) this.stats.budget += fx.budget;
    if (fx.xp) this.stats.xp += fx.xp;
  }

  sendHome(ids, eventDuration) {
    ids.forEach((id) => {
      const s = this.member(id);
      s.energy = clamp(s.energy - eventDuration * 0.6, 0, 100);
      const t = this.travelTime(s, this.home);
      Object.assign(s, { status: t ? 'return' : 'idle', eventId: null, from: { x: s.x, y: s.y }, to: this.home, departAt: this.clock, arriveAt: this.clock + t });
    });
  }

  resolve(ev) {
    const hasLeader = ev.team.includes('you');
    // Without the needed skills the team cannot do the job, whatever was decided.
    const p = ev.missing?.length ? 0 : ev.caseStars != null ? Number(ev.caseStars >= 2)
      : clamp(ev.baseChance + (ev.chanceMod || 0), 0.05, 0.98);
    const ok = Math.random() < p;
    ev.status = ok ? 'done' : 'failed';
    let contact = null;
    if (ok) {
      this.applyEffects(ev.def.success);
      if (ev.def.contact) {
        contact = { id: ev.def.contact, met: hasLeader };
        if (hasLeader) this.learned.contacts.add(ev.def.contact);
      }
    } else {
      this.applyEffects(ev.def.failure);
      this.stats.xp += Math.round((ev.def.success?.xp || 0) * 0.25);
    }
    this.sendHome(ev.team, ev.def.duration || 20);
    this.emit('resolve', { ev, ok, contact, chance: p, missing: ev.missing || [] });
    this.trigger(ok ? ev.def.next?.success : ev.def.next?.failure, ev);
  }

  spawn({ def, cause }) {
    const ev = { id: def.id, def, status: 'open', spawnAt: this.clock, deadline: this.clock + (def.expires || 45), team: [], cause };
    if (def.absent) {
      const s = this.member(def.absent.staff);
      if (s) s.absentUntil = toMin(def.absent.until);
    }
    this.events.push(ev);
    this.emit('spawn', ev);
  }

  // Advance the simulation. dt is real seconds; 1 real second = 1 game minute at speed 1.
  tick(dt) {
    if (this.paused || this.over) return;
    const step = Math.min(dt, 1) * this.speed; // tolerate slow frames without big jumps
    this.clock += step;

    while (this.queue.length && this.queue[0].at <= this.clock) this.spawn(this.queue.shift());

    for (const s of this.staff) {
      if (s.status === 'travel' || s.status === 'return') {
        const span = s.arriveAt - s.departAt;
        const k = span <= 0 ? 1 : clamp((this.clock - s.departAt) / span, 0, 1);
        s.x = s.from.x + (s.to.x - s.from.x) * k;
        s.y = s.from.y + (s.to.y - s.from.y) * k;
        s.energy = clamp(s.energy - step * 0.08, 0, 100);
        if (k >= 1) s.status = s.status === 'travel' ? 'onsite' : 'idle';
      } else if (s.status === 'idle') {
        s.energy = clamp(s.energy + step * 0.35, 0, 100);
        if (s.absentUntil > this.clock) { s.status = 'absent'; this.emit('absent', s); }
      } else if (s.status === 'absent' && this.clock >= s.absentUntil) {
        s.status = 'idle'; s.energy = 100; this.emit('back', s);
      }
    }

    for (const ev of this.events) {
      if (ev.status === 'open' && this.clock >= ev.deadline) {
        ev.status = 'expired';
        this.applyEffects(ev.def.failure);
        this.emit('expire', ev);
        this.trigger(ev.def.next?.failure, ev);
      } else if (ev.status === 'enroute' && this.clock >= ev.arriveAt) {
        if (ev.def.decision || ev.def.challenge) {
          // Work starts at once while the marker flashes. The player answers by clicking it
          // before decideBy; otherwise the question is missed and points are taken.
          const work = ev.def.duration || 20;
          ev.status = 'decision';
          ev.arrivedAt = this.clock;
          ev.finishAt = this.clock + work;
          ev.decideBy = this.clock + Math.max(work, MIN_DECISION_TIME);
          this.emit('decision', ev);
        } else {
          ev.status = 'onsite';
          ev.finishAt = this.clock + (ev.def.duration || 20);
          this.emit('change', ev);
        }
      } else if (ev.status === 'decision' && this.clock >= ev.decideBy) {
        this.missDecision(ev);
      } else if (ev.status === 'onsite' && this.clock >= ev.finishAt) {
        this.resolve(ev);
      }
    }

    const allDone = !this.queue.length && this.events.every((e) => ['done', 'failed', 'expired'].includes(e.status));
    if (this.clock >= this.end || allDone) this.finish();
  }

  finish() {
    if (this.over) return;
    this.over = true;
    // Anything still open at the end of the shift counts as missed.
    for (const ev of this.events) if (['open', 'enroute', 'decision', 'onsite'].includes(ev.status)) { ev.status = 'expired'; this.applyEffects(ev.def.failure); }
    const xp = this.stats.xp;
    const stars = this.level.stars.filter((t) => xp >= t).length;
    const bonusDefs = (this.level.followups || []).filter((f) => f.bonus);
    const emails = this.events.filter((e) => isEmail(e.def));
    this.emit('end', {
      levelId: this.level.id, xp, stars, stats: { ...this.stats }, startStats: this.startStats,
      handled: this.events.filter((e) => e.status === 'done').length,
      missed: this.events.filter((e) => e.status !== 'done').length,
      // Scheduled events plus every follow-up that was triggered, even if the shift ended first.
      total: this.level.events.length + this.triggered.size, decisionsRight: this.decisionsRight,
      decisionsTotal: [...this.level.events, ...[...this.triggered].map((id) => this.followups[id])].filter((e) => e.decision || e.challenge).length,
      bonusFound: bonusDefs.filter((f) => this.triggered.has(f.id)).length, bonusTotal: bonusDefs.length,
      emailsRight: emails.filter((e) => e.status === 'done').length, emailsTotal: emails.length,
      contacts: [...this.learned.contacts], policies: [...this.learned.policies],
      badge: this.level.badge?.id,
    });
  }
}
