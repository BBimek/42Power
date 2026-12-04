// Validates game content: every level reference must point to an existing
// location, policy, contact, team member, topic, follow-up and study module.
// Also checks the knowledge test. Exits 1 on problems.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'config', 'duty');
const read = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
const errors = [];

const journey = read('journey.json');
const locations = new Set(read('locations.json').locations.map((l) => l.id));
const team = read('team.json');
const members = new Set(team.members.map((m) => m.id));
const skills = new Set(team.skills.map((s) => s.id));
const contacts = new Set(read('contacts.json').contacts.map((c) => c.id));
const pol = read('policies.json');
const policies = new Set(pol.policies.map((p) => p.id));
const modules = new Set(read('modules.json').modules.map((m) => m.id));
const quiz = read('quiz.json');
const topics = new Set(Object.keys(pol.topics));
const TYPES = new Set(['incident', 'meeting', 'task', 'request', 'social', 'desk', 'event', 'email', 'conflict']);
// Major conflicts open an open challenge (config/challenges/*.json) by its id.
const CH_DIR = path.join(DIR, '..', 'challenges');
const challengeIds = new Set(fs.readdirSync(CH_DIR).filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(fs.readFileSync(path.join(CH_DIR, f), 'utf8')).id));
const TIME = /^\d{2}:\d{2}$/;

// Skills do not add up in the game: each needed skill must be covered by one person.
// Checks that some team of min..max people from the level (leader included when required) can do the job.
function solvable(lv, ev, min, max) {
  const staff = [{ ...team.leader, id: 'you' }, ...lv.team.map((id) => team.members.find((m) => m.id === id)).filter(Boolean)];
  const needs = Object.entries(ev.needs?.skills || {});
  const pick = (from, k, chosen) => {
    if (chosen.length === k) {
      if (ev.leader === 'required' && !chosen.some((s) => s.id === 'you')) return false;
      return needs.every(([sk, lvl]) => chosen.some((s) => (s.skills[sk] || 0) >= lvl));
    }
    return from.some((s, i) => pick(from.slice(i + 1), k, [...chosen, s]));
  };
  for (let k = min; k <= Math.min(max, staff.length); k++) if (pick(staff, k, [])) return true;
  return false;
}

// Onboarding goal shown on the journey screen.
if (!(journey.xpGoal > 0)) errors.push('journey.json: "xpGoal" must be a positive number');
(journey.ranks || []).forEach((r, i) => {
  if (typeof r.xp !== 'number' || !r.name?.en || !r.name?.cs) errors.push(`journey.json: rank ${i} needs "xp" and a name in en and cs`);
});

for (const file of journey.levels) {
  const lv = read(file);
  const where = (id) => `${file}${id ? ` [${id}]` : ''}`;
  if (!TIME.test(lv.start) || !TIME.test(lv.end)) errors.push(`${where()}: start/end must be HH:MM`);
  if (!Array.isArray(lv.stars) || lv.stars.length !== 3) errors.push(`${where()}: stars needs 3 XP thresholds`);
  lv.team.forEach((m) => members.has(m) || errors.push(`${where()}: unknown team member "${m}"`));
  const ids = new Set();
  const followups = new Set((lv.followups || []).map((f) => f.id));
  const referenced = new Set();
  const refs = (at, list) => [].concat(list || []).forEach((id) => {
    referenced.add(id);
    if (!followups.has(id)) errors.push(`${at}: "next" points to unknown follow-up "${id}"`);
  });
  const all = [...lv.events.map((e) => ({ ...e, isFollowup: false })), ...(lv.followups || []).map((e) => ({ ...e, isFollowup: true }))];
  for (const ev of all) {
    const at = where(ev.id);
    if (ids.has(ev.id)) errors.push(`${at}: duplicate event id`);
    ids.add(ev.id);
    if (ev.isFollowup) {
      if (typeof ev.delay !== 'number' || ev.delay < 0) errors.push(`${at}: follow-up needs a "delay" in minutes`);
    } else {
      if (!TIME.test(ev.at)) errors.push(`${at}: "at" must be HH:MM`);
      if (ev.at < lv.start || ev.at >= lv.end) errors.push(`${at}: starts outside the level time`);
    }
    refs(at, ev.next?.success);
    refs(at, ev.next?.failure);
    ev.decision?.options?.forEach((o) => refs(at, o.next));
    if (!TYPES.has(ev.type)) errors.push(`${at}: unknown type "${ev.type}"`);
    if (!topics.has(ev.topic)) errors.push(`${at}: unknown topic "${ev.topic}"`);
    if (ev.contact && !contacts.has(ev.contact)) errors.push(`${at}: unknown contact "${ev.contact}"`);
    if (ev.leader && !['required', 'preferred'].includes(ev.leader)) errors.push(`${at}: leader must be required or preferred`);
    if (ev.absent && !members.has(ev.absent.staff)) errors.push(`${at}: unknown absent staff "${ev.absent.staff}"`);
    if (ev.type === 'email') {
      // Email quests: a sender and a reply to choose, but no place, people or work time.
      const from = typeof ev.from === 'string' ? members.has(ev.from) || contacts.has(ev.from) : ev.from?.en && ev.from?.cs;
      if (!from) errors.push(`${at}: email "from" must be a team member id, a contact id or { en, cs }`);
      if (!ev.decision) errors.push(`${at}: email needs a decision (the reply options)`);
      if (!ev.text?.en || !ev.text?.cs) errors.push(`${at}: email text needs en and cs`);
      ['location', 'needs', 'leader', 'duration'].forEach((k) => k in ev && errors.push(`${at}: email should not have "${k}"`));
    } else {
      if (!locations.has(ev.location)) errors.push(`${at}: unknown location "${ev.location}"`);
      Object.keys(ev.needs?.skills || {}).forEach((s) => skills.has(s) || errors.push(`${at}: unknown skill "${s}"`));
      const min = ev.needs?.people || 1;
      const max = ev.needs?.maxPeople ?? min + 1;
      if (max < min) errors.push(`${at}: maxPeople (${max}) is lower than people (${min})`);
      if (!solvable(lv, ev, min, max)) errors.push(`${at}: no team of ${min}-${max} people from this level covers the needed skills`);
    }
    if (!ev.title?.en || !ev.title?.cs) errors.push(`${at}: title needs en and cs`);
    if (ev.challenge) {
      if (!challengeIds.has(ev.challenge)) errors.push(`${at}: unknown challenge "${ev.challenge}"`);
      if (ev.leader !== 'required') errors.push(`${at}: a major conflict (challenge) needs leader "required"`);
      if (ev.decision || ev.type === 'email') errors.push(`${at}: a major conflict has no decision and is not an email`);
    }
    if (ev.decision) {
      if (!policies.has(ev.decision.policy)) errors.push(`${at}: unknown policy "${ev.decision.policy}"`);
      if (!ev.decision.options?.some((o) => o.correct)) errors.push(`${at}: decision needs a correct option`);
    }
  }
  followups.forEach((id) => referenced.has(id) || errors.push(`${where(id)}: follow-up is never triggered by any "next"`));
  const emails = all.filter((e) => e.type === 'email').length;
  console.log(`${file}: ${lv.events.length} events, ${followups.size} follow-ups, ${emails} emails`);
}

// Handbook rules from the materials must point to a study module.
pol.policies.forEach((p) => p.module && !modules.has(p.module) && errors.push(`policies.json [${p.id}]: unknown module "${p.module}"`));

// Knowledge test: valid questions and enough of them per module for the full test.
const perModule = {};
for (const q of quiz.questions) {
  const at = `quiz.json [${q.id}]`;
  if (!modules.has(q.module)) errors.push(`${at}: unknown module "${q.module}"`);
  if (!q.text?.en || !q.text?.cs) errors.push(`${at}: text needs en and cs`);
  if (!Array.isArray(q.options) || q.options.length < 2) errors.push(`${at}: needs at least 2 options`);
  else if (!(q.correct >= 0 && q.correct < q.options.length)) errors.push(`${at}: "correct" must be an option index`);
  q.options?.forEach((o, i) => (o.en && o.cs) || errors.push(`${at}: option ${i} needs en and cs`));
  perModule[q.module] = (perModule[q.module] || 0) + 1;
}
const need = Math.max(quiz.full.perModule, quiz.short.perModule);
modules.forEach((m) => (perModule[m] || 0) >= need || errors.push(`quiz.json: module "${m}" needs at least ${need} questions`));
console.log(`quiz.json: ${quiz.questions.length} questions in ${Object.keys(perModule).length} modules`);

// Level quiz for the third star: needs settings and enough dilemmas or questions per level.
const lq = quiz.level;
if (!(lq?.questions > 0) || !(lq?.passPercent > 0 && lq.passPercent <= 100)) errors.push('quiz.json: "level" needs "questions" and "passPercent" (1-100)');
else journey.levels.forEach((file) => {
  const n = read(file).events.filter((e) => e.decision).length;
  if (n < lq.questions) errors.push(`${file}: the level quiz needs at least ${lq.questions} decisions, found ${n}`);
});

// Reward for collecting every star.
const v = journey.reward?.voucher;
if (v && (!v.value?.en || !v.value?.cs || !v.items?.en || !v.items?.cs)) errors.push('journey.json: reward.voucher needs "value" and "items" in en and cs');

if (errors.length) {
  console.error(`\n${errors.length} problem(s):\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log('Content OK');
