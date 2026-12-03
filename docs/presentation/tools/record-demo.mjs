// Records the demo video and the slide screenshots from the running game.
// Needs: the game running (make run), ffmpeg on PATH, and `npm ci && npx playwright install chromium` here.
// Usage: node record-demo.mjs   ->   ../assets/demo.mp4 and ../assets/shot-*.png
// Uses its own browser profile, so your own browser progress is not touched.
import { chromium } from 'playwright';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..', '..');
const OUT = path.join(HERE, 'out');
const ASSETS = path.join(HERE, '..', 'assets');
const BASE = process.env.DEMO_URL || 'http://localhost:8080';
// Dummy test login from .env.example.
const USER = process.env.DEMO_USER || 'leader';
const PASS = process.env.DEMO_PASSWORD || 'leader123';
const FPS = 30;
const FF = 4; // waiting parts are sped up this much in the final video
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(ASSETS, { recursive: true });

const content = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'config', 'content', f), 'utf8'));
const quiz = content('quiz.json');
const levels = content('journey.json').levels.map(content);

// ---------- Recording: CDP screencast frames piped into ffmpeg at a constant frame rate ----------
class Recorder {
  constructor(page, file) { Object.assign(this, { page, file, marks: [] }); }

  async start() {
    this.ff = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', String(FPS), '-i', 'pipe:0',
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '14', '-pix_fmt', 'yuv420p', this.file], { stdio: ['pipe', 'inherit', 'inherit'] });
    this.cdp = await this.page.context().newCDPSession(this.page);
    this.cdp.on('Page.screencastFrame', ({ data, sessionId }) => {
      this.last = Buffer.from(data, 'base64');
      this.cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    });
    await this.cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1080 });
    this.t0 = Date.now();
    this.n = 0;
    this.timer = setInterval(() => this.pump(), 8);
  }

  // Writes the latest frame as often as needed to keep the video in step with the clock.
  pump() {
    if (!this.last) return;
    const want = Math.floor(((Date.now() - this.t0) / 1000) * FPS);
    while (this.n < want) { this.ff.stdin.write(this.last); this.n++; }
  }

  mark(type) { this.marks.push({ type, t: (Date.now() - this.t0) / 1000 }); }

  async stop() {
    this.pump();
    clearInterval(this.timer);
    await this.cdp.send('Page.stopScreencast').catch(() => {});
    this.ff.stdin.end();
    await once(this.ff, 'close');
    return { file: this.file, marks: this.marks, end: this.n / FPS };
  }
}

// ---------- Overlay for the video only: a visible cursor, click ripples, captions, fast-forward badge ----------
const overlayScript = () => {
  // Same random numbers on every run, so outcomes in the recorded demo are repeatable.
  let seed = 20261204;
  Math.random = () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const init = () => {
    if (document.getElementById('demo-cursor')) return;
    const style = document.createElement('style');
    style.textContent = `
      #demo-cursor{position:fixed;left:0;top:0;width:28px;height:28px;z-index:100000;pointer-events:none}
      .demo-ripple{position:fixed;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;border:3px solid #78FAAE;z-index:99999;pointer-events:none;animation:demo-rip .55s ease-out forwards}
      @keyframes demo-rip{from{transform:scale(.3);opacity:1}to{transform:scale(1.5);opacity:0}}
      #demo-caption{position:fixed;left:22px;bottom:22px;max-width:52%;z-index:99998;pointer-events:none;background:#0E3A2Ff2;color:#fff;
        border-left:6px solid #78FAAE;border-radius:10px;padding:12px 18px;font:700 23px/1.3 system-ui,"Noto Sans",sans-serif;box-shadow:0 8px 24px #0007}
      #demo-caption:empty{display:none}
      #demo-ff{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:99998;pointer-events:none;background:#78FAAEe6;color:#0E3A2F;
        font:800 30px system-ui,"Noto Sans",sans-serif;padding:10px 24px;border-radius:999px;display:none}
      .demo-clean #demo-caption,.demo-clean #demo-cursor,.demo-clean #demo-ff{display:none!important}
      .toasts{left:auto!important;right:14px!important;width:330px!important;transform:none!important;pointer-events:none}`;
    document.head.appendChild(style);
    const cur = document.createElement('div');
    cur.id = 'demo-cursor';
    cur.innerHTML = '<svg viewBox="0 0 24 24" width="28" height="28"><path d="M3 2l7 19 2.6-7.6L20 11z" fill="#fff" stroke="#0E3A2F" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    cur.style.transform = 'translate(640px,360px)';
    const cap = document.createElement('div');
    cap.id = 'demo-caption';
    const ff = document.createElement('div');
    ff.id = 'demo-ff';
    ff.textContent = '⏩ fast-forward';
    document.body.append(cur, cap, ff);
    document.addEventListener('mousemove', (e) => { cur.style.transform = `translate(${e.clientX - 3}px,${e.clientY - 2}px)`; }, true);
    document.addEventListener('mousedown', (e) => {
      const r = document.createElement('div');
      r.className = 'demo-ripple';
      r.style.left = `${e.clientX}px`; r.style.top = `${e.clientY}px`;
      document.body.appendChild(r);
      setTimeout(() => r.remove(), 600);
    }, true);
    window.__demo = {
      caption: (t) => { cap.textContent = t; },
      ff: (on) => { ff.style.display = on ? 'block' : 'none'; },
      clean: (on) => document.documentElement.classList.toggle('demo-clean', on),
    };
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
};

// ---------- Helpers ----------
let page;
let rec;
const wait = (ms) => page.waitForTimeout(ms);
const caption = (text) => page.evaluate((x) => window.__demo.caption(x), text);
const pos = { x: 640, y: 360 };

async function moveTo(locator) {
  await locator.scrollIntoViewIfNeeded();
  const b = await locator.boundingBox();
  const x = b.x + b.width / 2;
  const y = b.y + Math.min(b.height / 2, 22);
  const steps = Math.max(8, Math.round(Math.hypot(x - pos.x, y - pos.y) / 30));
  await page.mouse.move(x, y, { steps });
  Object.assign(pos, { x, y });
}

async function click(target, after = 300) {
  const loc = typeof target === 'string' ? page.locator(target).first() : target;
  await loc.waitFor({ state: 'visible' });
  await moveTo(loc);
  await wait(140);
  await page.mouse.down();
  await page.mouse.up();
  await wait(after);
}

async function type(sel, text) {
  await click(sel, 100);
  await page.keyboard.type(text, { delay: 55 });
}

// Waits for game time to pass. The game runs at 4x and the clip is sped up FF times more.
async function fastForward(waitFor) {
  rec.mark('ff-start');
  await page.evaluate(() => window.__demo.ff(true));
  await waitFor();
  await page.evaluate(() => window.__demo.ff(false));
  rec.mark('ff-end');
}

// Full-screen still for the slides; with card = true also the open dialog on its own.
async function shot(name, card = false) {
  await page.evaluate(() => window.__demo.clean(true));
  await page.screenshot({ path: path.join(ASSETS, `shot-${name}.png`) });
  if (card) await page.locator('#modal-card').screenshot({ path: path.join(ASSETS, `card-${name}.png`) });
  await page.evaluate(() => window.__demo.clean(false));
}

// Clicks the option button whose text is the right (or wrong) answer.
const optionByText = (scope, text) => page.locator(`${scope} .option`).filter({ hasText: text }).first();
function rightAnswerFor(qText, contextTitle) {
  if (contextTitle) {
    for (const lv of levels) {
      const ev = lv.events.find((e) => e.title.en === contextTitle);
      if (ev) return ev.decision.options.find((o) => o.correct).text.en;
    }
  }
  const q = quiz.questions.find((x) => x.text.en === qText);
  return q.options[q.correct].en;
}

async function answerQuestion(correct, readMs) {
  const main = page.locator('#test-main');
  const q = await main.locator('h2').first().textContent();
  const ctx = (await main.locator('.q-context b').count()) ? await main.locator('.q-context b').textContent() : null;
  const right = rightAnswerFor(q, ctx);
  await wait(readMs);
  const opts = main.locator('.option');
  const target = correct ? opts.filter({ hasText: right }).first() : opts.filter({ hasNotText: right }).first();
  await click(target, 150);
  await click('#test-next', 120);
}

async function newSession(browser, progress) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
  await context.addInitScript(overlayScript);
  page = await context.newPage();
  await page.goto(BASE);
  await page.evaluate(([user, p]) => {
    localStorage.clear();
    localStorage.setItem('lod.lang', 'en');
    localStorage.setItem(`lod.progress.${user}`, JSON.stringify(p));
  }, [USER, progress]);
  await page.reload();
  await page.waitForSelector('#login-form');
  return context;
}

const date = new Date().toISOString();
const allBadges = levels.map((l) => l.badge?.id).filter(Boolean);
// Part 1: a leader on day 1 who already has 2 stars in level 1.
const seedPlay = { levels: { l1: { stars: 2, xp: 360, done: true } }, contacts: ['hrbp', 'safety'], policies: ['access', 'intranet', 'accounts', 'safety-report'],
  badges: ['first-day'], tests: [], unlocked: [], certified: false, voucher: null };
// Part 2: every level at 3 stars, voucher not shown yet.
const seedPerfect = { levels: Object.fromEntries(levels.map((l, i) => [l.id, { stars: 3, xp: [420, 640, 740, 560, 560, 500][i] || 500, done: true }])),
  contacts: [], policies: [], badges: [...allBadges, 'certified'], tests: [{ mode: 'full', percent: 90, passed: true, date }], unlocked: [], certified: true, voucher: null };

// ---------- Part 1: play a shift, answer an email, earn the 3rd star with the quiz, take the test ----------
async function partPlay(browser) {
  const ctx = await newSession(browser, seedPlay);
  rec = new Recorder(page, path.join(OUT, 'part1.mp4'));
  await rec.start();
  await wait(400);
  rec.mark('cut');
  await type('[name=user]', USER);
  await type('[name=password]', PASS);
  await click('#login-form button[type=submit]', 600);
  await page.waitForSelector('#screen-journey:not([hidden])');
  await caption('One journey: 6 levels = your first year as a leader');
  await wait(2600);
  await shot('journey');
  await caption('The quiz for the 3rd ★ is always visible. It opens at 2 ★');
  await click('[data-quiz-locked="1"]', 2200);
  await moveTo(page.locator('[data-quiz="0"]'));
  await wait(1200);

  await caption('Each level is one shift on the plant map');
  await click('[data-level="0"]', 1600);
  await click('#go', 200);
  await click('.speed [data-speed="4"]', 200);
  await caption('Map tasks: send the right people');
  await fastForward(() => page.waitForSelector('#feed li[data-id="kickoff"]', { timeout: 60000 }));
  await click('.speed [data-speed="0"]', 200);
  await click('#feed li[data-id="kickoff"]', 900);
  await caption('Skills don’t add up: one person must have the level');
  await click('.pick-list input[value="you"]', 700);
  await click('.pick-list input[value="lucie"]', 1500);
  await shot('dispatch');
  await click('#send-btn', 200);
  await click('.speed [data-speed="1"]', 200);
  await page.waitForSelector('#feed li.st-decision[data-id="kickoff"]');
  await caption('On site you decide, based on company rules');
  await wait(900);
  await click('#feed li[data-id="kickoff"]', 2200);
  const kick = levels[0].events.find((e) => e.id === 'kickoff');
  await click(optionByText('#modal-card', kick.decision.options.find((o) => o.correct).text.en), 500);
  await caption('A good decision opens a 🎁 bonus quest');
  await wait(2800);
  await shot('feedback', true);
  await click('#cont', 200);
  await click('.speed [data-speed="4"]', 200);

  await caption('Email quests arrive in the inbox');
  await fastForward(() => page.waitForSelector('#inbox li[data-mail="manual-idea"]', { state: 'attached', timeout: 60000 }));
  await wait(900);
  await click('#hud-mail', 1500);
  await caption('Nobody is sent. Pick the best reply');
  await wait(1400);
  await shot('email', true);
  const mail = levels[0].followups.find((e) => e.id === 'manual-idea');
  await click(optionByText('#modal-card', mail.decision.options.find((o) => o.correct).text.en), 2200);
  await click('#cont', 200);
  await caption('');
  await click('#tab-tasks', 200);
  await fastForward(() => page.waitForSelector('#feed li[data-id="kickoff"].st-done, #feed li[data-id="kickoff"].st-failed', { state: 'attached', timeout: 60000 }));
  const kickOk = await page.locator('#feed li[data-id="kickoff"].st-done').count();
  console.log(`kickoff ${kickOk ? 'succeeded' : 'failed'}`);
  await wait(500);
  await click('#end-day', 500);
  await caption('Shift report: stars, emails and bonus quests');
  await wait(1600);
  await page.evaluate(() => document.querySelector('#modal-card').scrollTo({ top: 9999, behavior: 'smooth' }));
  await wait(1300);
  await shot('report');
  await caption('2 ★? Pass a 5-question quiz for the 3rd star');
  await click('#quiz', 900);
  await answerQuestion(true, 1500);
  for (let i = 1; i < 5; i++) await answerQuestion(true, 350);
  await caption('Third star earned without replaying');
  await wait(2600);
  await shot('quiz');
  await click('#quiz-done', 1800);

  await caption('Know it already? Take the knowledge test');
  await click('[data-test="full"]', 900);
  await fastForward(async () => {
    for (let i = 0; i < 20; i++) await answerQuestion(i % 2 === 0, 60);
  });
  await caption('Failed? You get study notes and levels to practise');
  await wait(1600);
  await page.evaluate(() => document.querySelector('.rec-list')?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  await wait(2200);
  await shot('test');
  await caption('');
  const out = await rec.stop();
  await ctx.close();
  return out;
}

// ---------- Part 2: all stars win the voucher, and the game speaks Czech too ----------
async function partVoucher(browser) {
  const ctx = await newSession(browser, seedPerfect);
  await page.locator('[name=user]').fill(USER);
  await page.locator('[name=password]').fill(PASS);
  rec = new Recorder(page, path.join(OUT, 'part2.mp4'));
  await rec.start();
  await wait(300);
  await page.locator('#login-form button[type=submit]').click();
  await page.waitForSelector('#modal-card .voucher');
  await wait(200);
  rec.mark('cut');
  await caption('All 18 ★ win a Škoda Shop voucher');
  await wait(3000);
  await shot('voucher', true);
  await click('#modal-card [data-close]', 500);
  await caption('Czech and English');
  await click('#screen-journey .lang-toggle', 1200);
  await page.evaluate(() => document.querySelector('#voucher-card').scrollIntoView({ behavior: 'smooth', block: 'center' }));
  await wait(2200);
  await caption('');
  await wait(300);
  const out = await rec.stop();
  await ctx.close();
  return out;
}

// ---------- Editing: cut the start, speed up waiting parts, join the parts ----------
function segments({ marks, end }) {
  const start = marks.find((m) => m.type === 'cut')?.t || 0;
  const list = [];
  let t = start;
  let ffAt = null;
  for (const m of marks) {
    if (m.t < start) continue;
    if (m.type === 'ff-start') { list.push({ a: t, b: m.t, speed: 1 }); ffAt = m.t; }
    if (m.type === 'ff-end' && ffAt != null) { list.push({ a: ffAt, b: m.t, speed: FF }); t = m.t; ffAt = null; }
  }
  list.push({ a: t, b: end, speed: 1 });
  return list.filter((s) => s.b - s.a > 0.05);
}

function edit(parts, file) {
  const filters = [];
  const labels = [];
  parts.forEach((p, i) => segments(p).forEach((s, j) => {
    const l = `v${i}_${j}`;
    filters.push(`[${i}:v]trim=start=${s.a.toFixed(3)}:end=${s.b.toFixed(3)},setpts=(PTS-STARTPTS)/${s.speed}[${l}]`);
    labels.push(`[${l}]`);
  }));
  filters.push(`${labels.join('')}concat=n=${labels.length}:v=1:a=0,fps=${FPS},format=yuv420p[out]`);
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...parts.flatMap((p) => ['-i', p.file]), '-filter_complex', filters.join(';'),
    '-map', '[out]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '21', '-movflags', '+faststart', file], { stdio: 'inherit' });
}

const browser = await chromium.launch();
try {
  const parts = [await partPlay(browser), await partVoucher(browser)];
  fs.writeFileSync(path.join(OUT, 'marks.json'), JSON.stringify(parts, null, 2));
  const file = path.join(ASSETS, 'demo.mp4');
  edit(parts, file);
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', '5', '-i', file, '-frames:v', '1', '-q:v', '3', path.join(ASSETS, 'demo-poster.jpg')]);
  const secs = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString().trim();
  console.log(`demo.mp4: ${Number(secs).toFixed(1)} s`);
} finally {
  await browser.close();
}
