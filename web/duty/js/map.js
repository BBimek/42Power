// SVG plant map: static buildings plus live event markers and staff tokens.
import { tc } from './i18n.js';

const NS = 'http://www.w3.org/2000/svg';
const TYPE_ICON = { incident: '🚨', meeting: '📅', task: '📋', request: '🙋', social: '☕', desk: '🗂️', event: '⭐', email: '📧', conflict: '🔥' };
export const typeIcon = (type) => TYPE_ICON[type] || '📌';

const el = (tag, attrs = {}, parent) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (parent) parent.appendChild(n);
  return n;
};

export class PlantMap {
  constructor(svg, mapData, onSelect) {
    this.svg = svg;
    this.data = mapData;
    this.onSelect = onSelect;
    this.markers = new Map();
    this.tokens = new Map();
    this.selected = null;
    this.drawStatic();
  }

  drawStatic() {
    const [w, h] = this.data.viewBox;
    const svg = this.svg;
    svg.innerHTML = '';
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    el('rect', { x: 0, y: 0, width: w, height: h, class: 'map-ground' }, svg);
    if (this.data.rail) {
      const [a, b] = this.data.rail;
      el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: 'map-rail' }, svg);
    }
    const roads = el('g', { class: 'map-roads' }, svg);
    for (const r of this.data.roads) el('polyline', { points: r.map((p) => p.join(',')).join(' ') }, roads);
    for (const p of this.data.parking || []) {
      const g = el('g', { class: 'map-parking', transform: `translate(${p.x},${p.y})` }, svg);
      el('rect', { x: -16, y: -12, width: 32, height: 24, rx: 4 }, g);
      el('text', { y: 5 }, g).textContent = p.label;
    }
    this.labels = el('g', {}, svg);
    for (const l of this.data.locations) {
      const g = el('g', { class: `map-bld kind-${l.kind}`, 'data-id': l.id }, this.labels);
      el('rect', { x: l.x - l.w / 2, y: l.y - l.h / 2, width: l.w, height: l.h, rx: 4 }, g);
      if (l.kind === 'hall') {
        // Roof ridges, like a factory hall seen from above.
        for (let i = 1; i < 4; i++) {
          const yy = l.y - l.h / 2 + (l.h * i) / 4;
          el('line', { x1: l.x - l.w / 2 + 6, y1: yy, x2: l.x + l.w / 2 - 6, y2: yy, class: 'ridge' }, g);
        }
      }
      el('text', { x: l.x, y: l.y + 5, class: 'bld-icon' }, g).textContent = l.icon;
      const label = el('text', { x: l.x, y: l.y + l.h / 2 + 14, class: 'bld-label' }, g);
      label.dataset.name = 'true';
      label.textContent = tc(l.name);
    }
    this.markerLayer = el('g', {}, svg);
    this.tokenLayer = el('g', {}, svg);
  }

  // Re-translate building labels after a language switch.
  relabel() {
    for (const g of this.labels.children) {
      const l = this.data.locations.find((x) => x.id === g.dataset.id);
      g.querySelector('[data-name]').textContent = tc(l.name);
    }
  }

  // Sync markers with the game's events. Called every frame.
  update(game) {
    const live = new Set();
    // Emails live in the inbox, not on the map.
    const onMap = game.events.filter((e) => e.def.type !== 'email' && !['done', 'failed', 'expired'].includes(e.status));
    for (const ev of onMap) {
      live.add(ev.id);
      let m = this.markers.get(ev.id);
      const loc = game.locs[ev.def.location];
      if (!m) m = this.createMarker(ev, loc);
      // Offset markers that share a building.
      const same = onMap.filter((e) => e.def.location === ev.def.location);
      const idx = same.indexOf(ev);
      const ox = (idx - (same.length - 1) / 2) * 34;
      m.g.setAttribute('transform', `translate(${loc.x + ox},${loc.y - loc.h / 2 - 22})`);
      m.g.setAttribute('class', `marker st-${ev.status} type-${ev.def.type}${this.selected === ev.id ? ' selected' : ''}`);
      // Timer ring: time left to respond, or work progress on site.
      let frac = 0;
      if (ev.status === 'open') frac = Math.max(0, (ev.deadline - game.clock) / (ev.deadline - ev.spawnAt));
      else if (ev.status === 'onsite') frac = Math.max(0, 1 - (ev.finishAt - game.clock) / (ev.def.duration || 20));
      else if (ev.status === 'decision') frac = Math.max(0, (ev.decideBy - game.clock) / (ev.decideBy - ev.arrivedAt)); // time left to answer
      else if (ev.status === 'enroute') frac = 1;
      m.ring.setAttribute('stroke-dashoffset', String(m.len * (1 - frac)));
    }
    for (const [id, m] of this.markers) if (!live.has(id)) { m.g.remove(); this.markers.delete(id); }

    for (const s of game.staff) {
      let tok = this.tokens.get(s.id);
      if (!tok) tok = this.createToken(s);
      const hidden = s.status === 'absent';
      tok.style.display = hidden ? 'none' : '';
      let { x, y } = s;
      if (s.status === 'idle' || s.status === 'onsite') {
        // Spread tokens standing at the same spot in a small circle.
        const a = (s.slot / game.staff.length) * Math.PI * 2;
        x += Math.cos(a) * 26; y += Math.sin(a) * 16 + 4;
      }
      tok.setAttribute('transform', `translate(${x.toFixed(1)},${y.toFixed(1)})`);
      tok.classList.toggle('tired', s.energy < 30);
    }
  }

  createMarker(ev, loc) {
    const g = el('g', { role: 'button', tabindex: 0, 'aria-label': tc(ev.def.title) }, this.markerLayer);
    el('circle', { r: 22, class: 'pulse' }, g);
    el('circle', { r: 16, class: 'pin' }, g);
    const len = 2 * Math.PI * 19;
    const ring = el('circle', { r: 19, class: 'ring', 'stroke-dasharray': len, transform: 'rotate(-90)' }, g);
    el('text', { y: 6, class: 'pin-icon' }, g).textContent = typeIcon(ev.def.type);
    if (ev.def.leader === 'required') el('text', { x: 14, y: -10, class: 'pin-star' }, g).textContent = '⭐';
    // "!" badge, shown by CSS only while the team waits on site for a decision.
    const alert = el('g', { class: 'pin-alert', transform: 'translate(-15,-15)' }, g);
    el('circle', { r: 8 }, alert);
    el('text', { y: 4 }, alert).textContent = '!';
    el('title', {}, g).textContent = `${tc(ev.def.title)} — ${tc(loc.name)}`;
    const pick = () => this.onSelect(ev.id);
    g.addEventListener('click', pick);
    g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
    const m = { g, ring, len };
    this.markers.set(ev.id, m);
    return m;
  }

  createToken(s) {
    const g = el('g', { class: `token${s.isLeader ? ' leader' : ''}` }, this.tokenLayer);
    el('circle', { r: s.isLeader ? 12 : 10, fill: s.color }, g);
    el('text', { y: 4 }, g).textContent = s.isLeader ? '★' : s.initials;
    el('title', {}, g).textContent = tc(s.name);
    this.tokens.set(s.id, g);
    return g;
  }
}
