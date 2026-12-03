// Loading content, login and saving player progress.

async function getJSON(path) {
  const res = await fetch(`/content/${path}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Cannot load ${path}`);
  return res.json();
}

// Loads every content file the game needs.
export async function loadContent() {
  const [journey, locations, team, contacts, policies, modules, quiz] = await Promise.all(
    ['journey.json', 'locations.json', 'team.json', 'contacts.json', 'policies.json', 'modules.json', 'quiz.json'].map(getJSON),
  );
  const levels = await Promise.all(journey.levels.map(getJSON));
  return { journey, locations, team, contacts, policies, modules, quiz, levels };
}

export async function login(user, password) {
  const res = await fetch('/api/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user, password }),
  });
  if (!res.ok) return null;
  const session = await res.json();
  sessionStorage.setItem('lod.session', JSON.stringify(session));
  return session;
}

export function currentSession() {
  try { return JSON.parse(sessionStorage.getItem('lod.session')); } catch { return null; }
}
export function logout() { sessionStorage.removeItem('lod.session'); }

// Progress lives in localStorage, one record per username.
const key = (user) => `lod.progress.${user}`;
// "unlocked" holds level ids opened early by a test recommendation.
// "voucher" is set once all stars are collected.
const empty = () => ({ levels: {}, contacts: [], policies: [], badges: [], tests: [], unlocked: [], certified: false, voucher: null });
const save = (user, p) => localStorage.setItem(key(user), JSON.stringify(p));

export function loadProgress(user) {
  try { return { ...empty(), ...JSON.parse(localStorage.getItem(key(user))) }; } catch { return empty(); }
}

export function saveLevelResult(user, result) {
  const p = loadProgress(user);
  const prev = p.levels[result.levelId] || { stars: 0, xp: 0 };
  p.levels[result.levelId] = { ...prev, stars: Math.max(prev.stars, result.stars), xp: Math.max(prev.xp, result.xp), done: true };
  p.contacts = [...new Set([...p.contacts, ...result.contacts])];
  p.policies = [...new Set([...p.policies, ...result.policies])];
  if (result.badge && result.stars > 0) p.badges = [...new Set([...p.badges, result.badge])];
  save(user, p);
  return p;
}

// Stores a knowledge test attempt. Passing certifies; failing opens the recommended levels.
export function saveTestResult(user, result) {
  const p = loadProgress(user);
  p.tests = [...p.tests, { mode: result.mode, percent: result.percent, passed: result.passed, date: new Date().toISOString() }].slice(-20);
  if (result.passed) { p.certified = true; p.badges = [...new Set([...p.badges, 'certified'])]; }
  p.unlocked = [...new Set([...p.unlocked, ...(result.unlock || [])])];
  save(user, p);
  return p;
}

// Level quiz: passing it lifts a 2-star level to 3 stars without replaying.
export function saveLevelQuiz(user, levelId, passed) {
  const p = loadProgress(user);
  const rec = p.levels[levelId];
  if (!rec) return p;
  rec.quizTries = (rec.quizTries || 0) + 1;
  if (passed && rec.stars === 2) { rec.stars = 3; rec.quizStar = true; }
  save(user, p);
  return p;
}

// Stores the reward voucher the first time all stars are collected.
export function claimVoucher(user, code) {
  const p = loadProgress(user);
  if (!p.voucher) { p.voucher = { code, date: new Date().toISOString() }; save(user, p); }
  return p;
}

export const totalStars = (p) => Object.values(p.levels).reduce((s, r) => s + (r.stars || 0), 0);
export const totalXp = (p) => Object.values(p.levels).reduce((s, r) => s + (r.xp || 0), 0);

// A level is unlocked when the previous one has at least one star,
// or when a failed test recommended it.
export function isUnlocked(progress, levels, index) {
  if (index === 0 || progress.unlocked.includes(levels[index].id)) return true;
  return (progress.levels[levels[index - 1].id]?.stars || 0) > 0;
}
