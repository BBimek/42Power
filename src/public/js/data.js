// Loading content, login and saving player progress.

async function getJSON(path) {
  const res = await fetch(`/content/${path}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Cannot load ${path}`);
  return res.json();
}

// Loads every content file the game needs.
export async function loadContent() {
  const [journey, locations, team, contacts, policies] = await Promise.all(
    ['journey.json', 'locations.json', 'team.json', 'contacts.json', 'policies.json'].map(getJSON),
  );
  const levels = await Promise.all(journey.levels.map(getJSON));
  return { journey, locations, team, contacts, policies, levels };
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
const empty = () => ({ levels: {}, contacts: [], policies: [], badges: [] });

export function loadProgress(user) {
  try { return { ...empty(), ...JSON.parse(localStorage.getItem(key(user))) }; } catch { return empty(); }
}

export function saveLevelResult(user, result) {
  const p = loadProgress(user);
  const prev = p.levels[result.levelId] || { stars: 0, xp: 0 };
  p.levels[result.levelId] = { stars: Math.max(prev.stars, result.stars), xp: Math.max(prev.xp, result.xp), done: true };
  p.contacts = [...new Set([...p.contacts, ...result.contacts])];
  p.policies = [...new Set([...p.policies, ...result.policies])];
  if (result.badge && result.stars > 0) p.badges = [...new Set([...p.badges, result.badge])];
  localStorage.setItem(key(user), JSON.stringify(p));
  return p;
}

// A level is unlocked when the previous one has at least one star.
export function isUnlocked(progress, levels, index) {
  if (index === 0) return true;
  return (progress.levels[levels[index - 1].id]?.stars || 0) > 0;
}
