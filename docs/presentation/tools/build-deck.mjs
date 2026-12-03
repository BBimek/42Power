// Exports the HTML deck (../index.html) to PDF and PPTX.
// Each slide is rendered at 1920x1080 and placed as a picture. The PPTX also gets the demo
// video on the demo slide and the speaker notes from the deck. Needs ffmpeg on PATH.
// Usage: node build-deck.mjs   ->   ../leader-on-duty.pdf and ../leader-on-duty.pptx
import { chromium } from 'playwright';
import PptxGenJS from 'pptxgenjs';
import JSZip from 'jszip';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DECK = path.resolve(HERE, '..');
const OUT = path.join(HERE, 'out', 'slides');
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto(pathToFileURL(path.join(DECK, 'index.html')).href);
await page.waitForLoadState('networkidle');

const count = await page.locator('.slide').count();
const slides = [];
for (let i = 0; i < count; i++) {
  await page.evaluate((n) => { location.hash = `#${n + 1}`; show(n); document.getElementById('demo').pause(); }, i);
  // In the export the demo slide shows the poster frame instead of the first video frame.
  await page.evaluate((n) => {
    const v = document.querySelectorAll('.slide')[n].querySelector('video');
    if (v) { v.dataset.src = v.getAttribute('src'); v.removeAttribute('src'); v.load(); }
  }, i);
  await page.evaluate(() => Promise.all([...document.images].map((im) => im.complete || new Promise((r) => { im.onload = im.onerror = r; }))));
  await page.waitForTimeout(150);
  const file = path.join(OUT, `slide-${String(i + 1).padStart(2, '0')}.jpg`);
  await page.screenshot({ path: file, type: 'jpeg', quality: 90 });
  const info = await page.evaluate((n) => {
    const s = document.querySelectorAll('.slide')[n];
    const v = s.querySelector('video');
    const r = v?.getBoundingClientRect();
    return {
      title: (s.querySelector('h1, h2')?.textContent || '').replace(/\s+/g, ' ').trim(),
      time: s.dataset.time,
      notes: s.querySelector('aside.notes')?.textContent.replace(/\s+/g, ' ').trim() || '',
      video: r ? { x: r.x, y: r.y, w: r.width, h: r.height, src: v.dataset.src } : null,
    };
  }, i);
  slides.push({ file, ...info });
}

// PDF: one picture per page. The demo slide shows the video poster.
const pdfHtml = path.join(OUT, 'pdf.html');
fs.writeFileSync(pdfHtml, `<html><body style="margin:0">${slides.map((s) => `<img src="${path.basename(s.file)}" style="display:block;width:1920px;height:1080px">`).join('')}</body></html>`);
const pdfPage = await browser.newPage();
await pdfPage.goto(pathToFileURL(pdfHtml).href, { waitUntil: 'load' });
await pdfPage.pdf({ path: path.join(DECK, 'leader-on-duty.pdf'), width: '1920px', height: '1080px', printBackground: true, pageRanges: `1-${count}` });
await browser.close();

// PPTX: 13.333 x 7.5 in. 1920 px = 13.333 in, so 144 px per inch.
const pptx = new PptxGenJS();
pptx.layout = 'LAYOUT_WIDE';
pptx.title = 'Leader on Duty';
pptx.author = 'Team 42Power';
const inch = (px) => px / 144;
for (const s of slides) {
  const slide = pptx.addSlide();
  slide.addImage({ path: s.file, x: 0, y: 0, w: 13.333, h: 7.5, altText: s.title });
  if (s.video) {
    const cover = path.join(HERE, 'out', 'cover.png');
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', '5', '-i', path.join(DECK, s.video.src), '-frames:v', '1', cover]);
    slide.addMedia({ type: 'video', path: path.join(DECK, s.video.src), x: inch(s.video.x), y: inch(s.video.y), w: inch(s.video.w), h: inch(s.video.h),
      cover: `data:image/png;base64,${fs.readFileSync(cover).toString('base64')}`, objectName: 'Demo video' });
  }
  slide.addNotes(`${s.time}\n\n${s.notes}`);
}
const pptxFile = path.join(DECK, 'leader-on-duty.pptx');
await pptx.writeFile({ fileName: pptxFile });
// Folder entries in the ZIP can stop cloud viewers from opening the file, so copy only the files.
const zipIn = await JSZip.loadAsync(fs.readFileSync(pptxFile));
const zipOut = new JSZip();
for (const [name, entry] of Object.entries(zipIn.files)) {
  if (!entry.dir) zipOut.file(name, await entry.async('nodebuffer'), { createFolders: false });
}
fs.writeFileSync(pptxFile, await zipOut.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
console.log(`${count} slides -> leader-on-duty.pdf, leader-on-duty.pptx`);
