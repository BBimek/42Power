// Loading content, the Leader Hub session and saving player progress.
// The game runs inside Leader Hub (#/duty): content comes from GET /api/duty/content/<file>,
// the player is the Leader Hub user, and progress is saved on the hub server (GET/PUT /api/duty/progress).

async function getJSON(path) {
  const res = await fetch(`/api/duty/content/${path}`, { cache: 'no-store', credentials: 'same-origin' });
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

// The signed-in Leader Hub user, or null. There is no separate game login.
export async function currentSession() {
  try {
    const res = await fetch('/api/session', { cache: 'no-store', credentials: 'same-origin' });
    if (!res.ok) return null;
    const s = await res.json();
    return { user: s.user, role: s.role };
  } catch { return null; }
}

// Progress is kept in memory while playing and saved to the hub server after each change.
// "unlocked" holds level ids opened early by a test recommendation.
// "voucher" is set once all stars are collected.
const empty = () => ({ levels: {}, contacts: [], policies: [], badges: [], tests: [], unlocked: [], certified: false, voucher: null });
let cache = empty();

export async function initProgress() {
  const res = await fetch('/api/duty/progress', { cache: 'no-store', credentials: 'same-origin' });
  if (!res.ok) throw new Error('Cannot load your progress');
  cache = { ...empty(), ...(await res.json()) };
  return cache;
}

let saving = Promise.resolve();
function save(p) {
  cache = p;
  const body = JSON.stringify(p);
  saving = saving.then(() => fetch('/api/duty/progress', {
    method: 'PUT', credentials: 'same-origin', keepalive: body.length < 60000,
    headers: { 'Content-Type': 'application/json' }, body,
  })).then((res) => {
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    window.parent?.postMessage({ type: 'duty-progress' }, window.location.origin); // the hub refreshes its tile
  }).catch((err) => console.warn('Could not save progress:', err.message));
}

// The user argument is kept so the game code does not need to change; progress always belongs to the hub user.
export function loadProgress() {
  return JSON.parse(JSON.stringify(cache));
}

export function saveLevelResult(user, result) {
  const p = loadProgress();
  const prev = p.levels[result.levelId] || { stars: 0, xp: 0 };
  p.levels[result.levelId] = { ...prev, stars: Math.max(prev.stars, result.stars), xp: Math.max(prev.xp, result.xp), done: true };
  p.contacts = [...new Set([...p.contacts, ...result.contacts])];
  p.policies = [...new Set([...p.policies, ...result.policies])];
  if (result.badge && result.stars > 0) p.badges = [...new Set([...p.badges, result.badge])];
  save(p);
  return p;
}

// Stores a knowledge test attempt. Passing certifies; failing opens the recommended levels.
export function saveTestResult(user, result) {
  const p = loadProgress();
  p.tests = [...p.tests, { mode: result.mode, percent: result.percent, passed: result.passed, date: new Date().toISOString() }].slice(-20);
  if (result.passed) { p.certified = true; p.badges = [...new Set([...p.badges, 'certified'])]; }
  p.unlocked = [...new Set([...p.unlocked, ...(result.unlock || [])])];
  save(p);
  return p;
}

// Level quiz: passing it lifts a 2-star level to 3 stars without replaying.
export function saveLevelQuiz(user, levelId, passed) {
  const p = loadProgress();
  const rec = p.levels[levelId];
  if (!rec) return p;
  rec.quizTries = (rec.quizTries || 0) + 1;
  if (passed && rec.stars === 2) { rec.stars = 3; rec.quizStar = true; }
  save(p);
  return p;
}

// Stores the reward voucher the first time all stars are collected.
export function claimVoucher(user, code) {
  const p = loadProgress();
  if (!p.voucher) { p.voucher = { code, date: new Date().toISOString() }; save(p); }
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
