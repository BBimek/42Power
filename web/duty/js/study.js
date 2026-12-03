// Study modules, the knowledge test and the level quiz: building a test, grading it and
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

// Modules whose rules a level teaches.
export const levelModules = (content, index) => new Set(content.modules.modules
  .filter((m) => levelsForModule(content, m.id).some((l) => l.index === index)).map((m) => m.id));

// Level quiz: the level's own dilemmas (with their situation as context) plus
// knowledge-test questions from the modules the level teaches. Random mix of "questions" items.
export function buildLevelQuiz(content, index) {
  const level = content.levels[index];
  const dilemmas = level.events.filter((e) => e.decision).map((e) => ({
    context: { title: e.title, text: e.text }, text: e.decision.prompt,
    options: e.decision.options.map((o) => o.text), correct: e.decision.options.findIndex((o) => o.correct),
    explain: e.decision.options.find((o) => o.correct)?.feedback,
  }));
  const modules = levelModules(content, index);
  const pool = [...dilemmas, ...content.quiz.questions.filter((q) => modules.has(q.module))];
  return shuffle(pool).slice(0, content.quiz.level.questions).map((q) => ({ q, order: shuffle(q.options.map((_, i) => i)) }));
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
  constructor(content, progress, mode, handlers) {
    Object.assign(this, { content, progress, mode, ...handlers });
    this.restart();
  }

  build() { return buildTest(this.content, this.progress, this.mode); }
  title() { return `🎓 ${t(this.mode === 'short' ? 'testShort' : 'testFull')}`; }
  tag(q) { const m = findModule(this.content, q.module); return `${m.icon} ${esc(tc(m.title))}`; }

  restart() {
    Object.assign(this, { items: this.build(), answers: [], index: 0, result: null });
    this.render();
  }

  render() {
    document.querySelector('#test-title').textContent = this.title();
    if (this.result) this.renderResult(); else this.renderQuestion();
  }

  // Score of the current answers: one row per question.
  grade() {
    const rows = this.items.map(({ q, order }, i) => ({ q, ok: order[this.answers[i]] === q.correct, chosen: order[this.answers[i]] }));
    const right = rows.filter((r) => r.ok).length;
    return { rows, right, percent: Math.round((right / rows.length) * 100) };
  }

  // Wrong answers with the right one and why.
  mistakesHtml(rows) {
    return rows.filter((x) => !x.ok).map((x) => `<li>
      <b>${esc(tc(x.q.text))}</b>${x.q.context ? ` <span class="muted small">(${esc(tc(x.q.context.title))})</span>` : ''}<br>
      <span class="small">❌ ${t('yourAnswer')}: ${esc(tc(x.q.options[x.chosen]))}</span><br>
      <span class="small">✅ ${t('correctAnswer')}: ${esc(tc(x.q.options[x.q.correct]))}</span>
      <p class="small muted">${esc(tc(x.q.explain))}</p></li>`).join('');
  }

  renderQuestion() {
    const { q, order } = this.items[this.index];
    const n = this.items.length;
    const chosen = this.answers[this.index];
    const main = document.querySelector('#test-main');
    main.innerHTML = `<div class="card test-q">
      <div class="test-progress"><span class="small muted">${t('questionOf', { i: this.index + 1, n })}</span>
        <span class="bar"><i style="width:${(this.index / n) * 100}%"></i></span></div>
      <span class="tag">${this.tag(q)}</span>
      ${q.context ? `<div class="q-context"><b>${esc(tc(q.context.title))}</b><p class="small">${esc(tc(q.context.text))}</p></div>` : ''}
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
    const { rows, right, percent } = this.grade();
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
    const wrong = this.mistakesHtml(r.rows);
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
    main.querySelector('#test-retake').onclick = () => this.restart();
    main.querySelector('#test-done').onclick = () => this.onExit();
  }
}

// Short quiz about one level. Offered when the best result is 2 stars:
// passing it gives the third star without replaying the level.
export class LevelQuiz extends TestSession {
  constructor(content, progress, levelIndex, handlers) {
    super(content, progress, 'level', { ...handlers, levelIndex });
  }

  get level() { return this.content.levels[this.levelIndex]; }
  build() { return buildLevelQuiz(this.content, this.levelIndex); }
  title() { return `🎓 ${t('levelQuizTitle', { title: tc(this.level.title) })}`; }
  tag(q) { return q.module ? super.tag(q) : `🎮 ${esc(tc(this.level.title))}`; }

  finish() {
    const { rows, right, percent } = this.grade();
    const passed = percent >= this.content.quiz.level.passPercent;
    this.result = { rows, right, percent, passed };
    this.progress = this.onSave(this.result);
    window.scrollTo(0, 0);
    this.render();
  }

  renderResult() {
    const r = this.result;
    const main = document.querySelector('#test-main');
    const wrong = this.mistakesHtml(r.rows);
    main.innerHTML = `
      <div class="card test-result ${r.passed ? 'pass' : 'fail'}">
        <div class="big-score">${r.percent}%</div>
        <h2>${r.passed ? `🎉 ${t('levelQuizPassed')}` : t('levelQuizFailed')}</h2>
        <p>${t('scoreLine', { right: r.right, total: r.rows.length, pass: this.content.quiz.level.passPercent })}</p>
        ${r.passed ? '<div class="big-stars"><span>★</span><span>★</span><span class="new-star">★</span></div>' : `<p class="small">${t('levelQuizFailNote')}</p>`}
      </div>
      ${wrong ? `<details class="card" ${r.passed ? '' : 'open'}><summary>${t('reviewAnswers')} (${r.rows.length - r.right})</summary><ul class="review-list">${wrong}</ul></details>` : ''}
      <div class="modal-actions">
        ${r.passed ? '' : `<button class="btn ghost" id="quiz-retake">${t('retakeQuiz')}</button>
          <button class="btn ghost" id="quiz-replay">${t('replayLevel')}</button>`}
        <button class="btn primary" id="quiz-done">${t('toJourney')}</button>
      </div>`;
    main.querySelector('#quiz-retake')?.addEventListener('click', () => this.restart());
    main.querySelector('#quiz-replay')?.addEventListener('click', () => this.onPlay(this.levelIndex));
    main.querySelector('#quiz-done').onclick = () => this.onExit();
  }
}
