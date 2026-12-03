// Validates game content: every level reference must point to an existing
// location, policy, contact, team member and topic. Exits 1 on problems.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'config', 'content');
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
const topics = new Set(Object.keys(pol.topics));
const TYPES = new Set(['incident', 'meeting', 'task', 'request', 'social', 'desk', 'event']);
const TIME = /^\d{2}:\d{2}$/;

for (const file of journey.levels) {
  const lv = read(file);
  const where = (id) => `${file}${id ? ` [${id}]` : ''}`;
  if (!TIME.test(lv.start) || !TIME.test(lv.end)) errors.push(`${where()}: start/end must be HH:MM`);
  if (!Array.isArray(lv.stars) || lv.stars.length !== 3) errors.push(`${where()}: stars needs 3 XP thresholds`);
  lv.team.forEach((m) => members.has(m) || errors.push(`${where()}: unknown team member "${m}"`));
  const ids = new Set();
  for (const ev of lv.events) {
    const at = where(ev.id);
    if (ids.has(ev.id)) errors.push(`${at}: duplicate event id`);
    ids.add(ev.id);
    if (!TIME.test(ev.at)) errors.push(`${at}: "at" must be HH:MM`);
    if (ev.at < lv.start || ev.at >= lv.end) errors.push(`${at}: starts outside the level time`);
    if (!locations.has(ev.location)) errors.push(`${at}: unknown location "${ev.location}"`);
    if (!TYPES.has(ev.type)) errors.push(`${at}: unknown type "${ev.type}"`);
    if (!topics.has(ev.topic)) errors.push(`${at}: unknown topic "${ev.topic}"`);
    if (ev.contact && !contacts.has(ev.contact)) errors.push(`${at}: unknown contact "${ev.contact}"`);
    if (ev.leader && !['required', 'preferred'].includes(ev.leader)) errors.push(`${at}: leader must be required or preferred`);
    if (ev.absent && !members.has(ev.absent.staff)) errors.push(`${at}: unknown absent staff "${ev.absent.staff}"`);
    Object.keys(ev.needs?.skills || {}).forEach((s) => skills.has(s) || errors.push(`${at}: unknown skill "${s}"`));
    if (!ev.title?.en || !ev.title?.cs) errors.push(`${at}: title needs en and cs`);
    if (ev.decision) {
      if (!policies.has(ev.decision.policy)) errors.push(`${at}: unknown policy "${ev.decision.policy}"`);
      if (!ev.decision.options?.some((o) => o.correct)) errors.push(`${at}: decision needs a correct option`);
    }
  }
  console.log(`${file}: ${lv.events.length} events`);
}

if (errors.length) {
  console.error(`\n${errors.length} problem(s):\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log('Content OK');
