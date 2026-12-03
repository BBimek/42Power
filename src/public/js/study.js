// Study modules and the knowledge test: building a test, grading it and
// recommending levels or reading for weak topics.
import { t, tc, esc } from './i18n.js';
import { totalStars, totalXp } from './data.js';
import { openModal, closeModal } from './ui-common.js';

const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

export const findModule = (content, id) => content.modules.modules.find((m) => m.id === id);
export const modulePolicies = (content, id) => content.policies.policies.filter((p) => p.module === id);

// Levels whose decisions teach a rule from this module, as { index, level }.
export function levelsForModule(content, id) {
  const ids = new Set(modulePolicies(content, id).map((p) => p.id));
  return content.levels.map((level, index) => ({ level, index })).filter(({ level }) =>
    [...level.events, ...(level.followups || [])].some((e) => ids.has(e.decision?.policy)));
}

// A module counts as practised once the player has unlocked one of its rules in a level.
export function practisedModules(content, progress) {
  const known = new Set(progress.policies);
  return new Set(content.modules.modules.filter((m) => modulePolicies(content, m.id).some((p) => known.has(p.id))).map((m) => m.id));
}

export function shortTestStatus(content, progress) {
  const need = content.quiz.short.unlock;
  const stars = totalStars(progress);
  const xp = totalXp(progress);
  return { open: stars >= need.stars || xp >= need.xp, stars, xp, needStars: need.stars, needXp: need.xp };
}

// Full test: the same number of questions for every module.
// Short test: fewer questions for modules already practised in the game.
function questionsPerModule(content, progress, mode) {
  const { full, short } = content.quiz;
  const practised = practisedModules(content, progress);
  return Object.fromEntries(content.modules.modules.map((m) =>
    [m.id, mode === 'short' && practised.has(m.id) ? short.perModule : full.perModule]));
}

export const testLength = (content, progress, mode) =>
  Object.values(questionsPerModule(content, progress, mode)).reduce((s, n) => s + n, 0);

export function buildTest(content, progress, mode) {
  const per = questionsPerModule(content, progress, mode);
  const picked = Object.entries(per).flatMap(([id, n]) => shuffle(content.quiz.questions.filter((q) => q.module === id)).slice(0, n));
  return shuffle(picked).map((q) => ({ q, order: shuffle(q.options.map((_, i) => i)) }));
}

export function bestTest(progress) {
  return progress.tests.reduce((best, r) => (!best || r.percent > best.percent ? r : best), null);
}

// Reading view for one module: summary, key points and where to practise it.
export function openModule(content, id, onPlay) {
  const m = findModule(content, id);
  if (!m) return;
  const levels = levelsForModule(content, id);
  openModal(`<span class="tag">📖 ${t('studyNotes')}</span>
    <h2>${m.icon} ${esc(tc(m.title))}</h2>
    <p>${esc(tc(m.summary))}</p>
    <ul class="study-points">${m.points.map((p) => `<li>${esc(tc(p))}</li>`).join('')}</ul>
    <p class="muted small">${t('source')}: ${esc(m.source)}</p>
    ${levels.length ? `<p class="small">🎮 ${t('practiseIn')}: ${levels.map(({ level, index }) =>
      `<button class="btn link" data-play="${index}">${index + 1}. ${esc(tc(level.title))}</button>`).join(' ')}</p>` : ''}
    <div class="modal-actions"><button class="btn primary" data-close>${t('continue')}</button></div>`, (card) => {
    card.querySelector('[data-close]').onclick = closeModal;
    card.querySelectorAll('[data-play]').forEach((b) => { b.onclick = () => { closeModal(); onPlay?.(Number(b.dataset.play)); }; });
  });
}

// One run of the knowledge test, rendered into #test-main.
export class TestSession {
  constructor(content, progress, mode, { onSave, onExit, onPlay, isOpen }) {
    Object.assign(this, { content, progress, mode, onSave, onExit, onPlay, isOpen });
    this.items = buildTest(content, progress, mode);
    this.answers = [];
    this.index = 0;
    this.result = null;
    this.render();
  }

  render() {
    document.querySelector('#test-title').textContent = `🎓 ${t(this.mode === 'short' ? 'testShort' : 'testFull')}`;
    if (this.result) this.renderResult(); else this.renderQuestion();
  }

  renderQuestion() {
    const { q, order } = this.items[this.index];
    const m = findModule(this.content, q.module);
    const n = this.items.length;
    const chosen = this.answers[this.index];
    const main = document.querySelector('#test-main');
    main.innerHTML = `<div class="card test-q">
      <div class="test-progress"><span class="small muted">${t('questionOf', { i: this.index + 1, n })}</span>
        <span class="bar"><i style="width:${(this.index / n) * 100}%"></i></span></div>
      <span class="tag">${m.icon} ${esc(tc(m.title))}</span>
      <h2>${esc(tc(q.text))}</h2>
      <div class="options" role="group">${order.map((orig, i) =>
        `<button class="option ${chosen === i ? 'selected' : ''}" aria-pressed="${chosen === i}" data-i="${i}">${esc(tc(q.options[orig]))}</button>`).join('')}</div>
      <div class="modal-actions">
        ${this.index > 0 ? `<button class="btn ghost" id="test-prev">← ${t('previous')}</button>` : ''}
        <button class="btn primary" id="test-next" ${chosen == null ? 'disabled' : ''}>${this.index === n - 1 ? t('finishTest') : t('next')}</button>
      </div></div>`;
    main.querySelectorAll('.option').forEach((b) => { b.onclick = () => { this.answers[this.index] = Number(b.dataset.i); this.renderQuestion(); }; });
    main.querySelector('#test-next').onclick = () => {
      if (this.index < n - 1) { this.index++; this.renderQuestion(); } else this.finish();
    };
    const prev = main.querySelector('#test-prev');
    if (prev) prev.onclick = () => { this.index--; this.renderQuestion(); };
    main.querySelector('#test-next').focus({ preventScroll: true });
  }

  finish() {
    const rows = this.items.map(({ q, order }, i) => ({ q, ok: order[this.answers[i]] === q.correct, chosen: order[this.answers[i]] }));
    const right = rows.filter((r) => r.ok).length;
    const percent = Math.round((right / rows.length) * 100);
    const passed = percent >= this.content.quiz.passPercent;
    const byModule = {};
    for (const r of rows) {
      const b = (byModule[r.q.module] ||= { right: 0, total: 0 });
      b.total++; if (r.ok) b.right++;
    }
    const weak = Object.entries(byModule).filter(([, b]) => b.right < b.total)
      .sort((a, b) => a[1].right / a[1].total - b[1].right / b[1].total).map(([id]) => id);
    // A failed test opens the levels that practise the weak topics.
    const unlock = passed ? [] : [...new Set(weak.flatMap((id) => levelsForModule(this.content, id).map(({ level }) => level.id)))];
    this.result = { mode: this.mode, rows, right, percent, passed, byModule, weak, unlock };
    this.progress = this.onSave(this.result);
    window.scrollTo(0, 0);
    this.render();
  }

  renderResult() {
    const r = this.result;
    const c = this.content;
    const main = document.querySelector('#test-main');
    const moduleRow = ([id, b]) => {
      const m = findModule(c, id);
      return `<li><span>${m.icon} ${esc(tc(m.title))}</span><span class="bar ${b.right < b.total ? 'low' : ''}"><i style="width:${(b.right / b.total) * 100}%"></i></span><b>${b.right}/${b.total}</b></li>`;
    };
    const recommend = r.weak.map((id) => {
      const m = findModule(c, id);
      const levels = levelsForModule(c, id);
      return `<li class="rec">
        <div><b>${m.icon} ${esc(tc(m.title))}</b><p class="small muted">${esc(tc(m.summary))}</p></div>
        <div class="rec-actions">
          <button class="btn small" data-study="${id}">📖 ${t('study')}</button>
          ${levels.slice(0, 2).map(({ level, index }) => this.isOpen(index)
            ? `<button class="btn small primary" data-play="${index}">🎮 ${index + 1}. ${esc(tc(level.title))}</button>`
            : `<span class="small muted">🔒 ${index + 1}. ${esc(tc(level.title))}</span>`).join('')}
        </div></li>`;
    }).join('');
    const wrong = r.rows.filter((x) => !x.ok).map((x) => `<li>
      <b>${esc(tc(x.q.text))}</b><br>
      <span class="small">❌ ${t('yourAnswer')}: ${esc(tc(x.q.options[x.chosen]))}</span><br>
      <span class="small">✅ ${t('correctAnswer')}: ${esc(tc(x.q.options[x.q.correct]))}</span>
      <p class="small muted">${esc(tc(x.q.explain))}</p></li>`).join('');
    main.innerHTML = `
      <div class="card test-result ${r.passed ? 'pass' : 'fail'}">
        <div class="big-score">${r.percent}%</div>
        <h2>${r.passed ? '🎉 ' + t('testPassed') : t('testFailed')}</h2>
        <p>${t('scoreLine', { right: r.right, total: r.rows.length, pass: c.quiz.passPercent })}</p>
        ${r.passed ? `<p class="badge">🎓 ${t('certifiedBadge')}</p>` : `<p class="small">${t('failAdvice')}</p>`}
        ${r.unlock.length ? `<p class="small">🔓 ${t('levelsUnlocked')}</p>` : ''}
      </div>
      ${r.weak.length ? `<div class="card"><h3>${r.passed ? t('worthReread') : t('recommended')}</h3><ul class="rec-list">${recommend}</ul></div>` : ''}
      <div class="card"><h3>${t('byTopic')}</h3><ul class="module-scores">${Object.entries(r.byModule).map(moduleRow).join('')}</ul></div>
      ${wrong ? `<details class="card"><summary>${t('reviewAnswers')} (${r.rows.length - r.right})</summary><ul class="review-list">${wrong}</ul></details>` : ''}
      <div class="modal-actions">
        <button class="btn ghost" id="test-retake">${t('retake')}</button>
        <button class="btn primary" id="test-done">${t('toJourney')}</button>
      </div>
      <p class="duck-note">🦆 ${t('duckApproved')}</p>`;
    main.querySelectorAll('[data-study]').forEach((b) => { b.onclick = () => openModule(c, b.dataset.study, this.onPlay); });
    main.querySelectorAll('[data-play]').forEach((b) => { b.onclick = () => this.onPlay(Number(b.dataset.play)); });
    main.querySelector('#test-retake').onclick = () => {
      Object.assign(this, { items: buildTest(c, this.progress, this.mode), answers: [], index: 0, result: null });
      this.render();
    };
    main.querySelector('#test-done').onclick = () => this.onExit();
  }
}
