#!/usr/bin/env node
/* ==========================================================================
   OurBank showcase reel
   Records the real app with Playwright (CDP screencast frames), then cuts a
   1920x1080 MP4 and a WebP poster with ffmpeg. See README.md.

     npm install && npm run record          full pipeline
     node record-showcase.mjs --keep        keep .work/ (raw frames, clips)

   Everything runs against a local static server on 127.0.0.1. The demo
   customer is fictional and is stored in the app's own sessionStorage
   format; sign-in and the deposit go through the real UI.
   ========================================================================== */
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import ffmpegPath from 'ffmpeg-static';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const WORK = path.join(HERE, '.work');
const FRAMES = path.join(WORK, 'frames');
const CLIPS = path.join(WORK, 'clips');
const OUT_MP4 = path.join(HERE, 'banking-app-showcase.mp4');
const OUT_POSTER = path.join(HERE, 'banking-app-poster.webp');
const KEEP = process.argv.includes('--keep');

/* 1680x945 CSS pixels at 8/7 = 1920x1080 device pixels. 945px is the
   shortest 16:9 height where the balance, the chart and the Deposit button
   share one frame, so the deposit pill's flight stays on screen.
   The scale is set on the browser itself (--force-device-scale-factor), not
   through Playwright's viewport emulation: CDP screencast frames are capped
   at the CSS viewport size under emulation, which would upscale 1680->1920. */
const VIEWPORT = { width: 1680, height: 945 };
const SCALE = 1920 / 1680;
const OUT_W = 1920;
const OUT_H = 1080;
const FPS = 30;
const XFADE = 0.4; // a whole number of frames, so dissolves step evenly
const CRF = 20;

/* ---------------------------------------------------------------- utils */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sleepUntil = (t) => sleep(Math.max(0, (t - now()) * 1000));
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const now = () => Date.now() / 1000;

// Seeded PRNG so cursor paths and typing rhythm are identical on every run
let seed = 0x0b4a2c;
function rand() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const between = (lo, hi) => lo + (hi - lo) * rand();

function ffmpeg(args) {
  const res = spawnSync(ffmpegPath, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
  if (res.status !== 0) throw new Error(`ffmpeg failed (${res.status}): ${args.join(' ')}`);
}

/* ------------------------------------------------------- static server */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};

function serve(root) {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://local').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(root, path.normalize(p));
    if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, body) => {
      if (err) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
      res.end(body);
    });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

/* ------------------------------------------------------- page-side marks
   Records the page-clock moment each scene's own entrance starts, so cuts
   line up with the app's animations rather than with Playwright's polling. */
const SCENE_READY = {
  hero: '#hero-title.in',
  login: '#login-panel.in',
  dash: '.statement.ready',
};

const MARKS_INIT = `(() => {
  if (window.top !== window) return;
  const watch = ${JSON.stringify(SCENE_READY)};
  const marks = (window.__marks = {});
  const check = () => {
    for (const [name, sel] of Object.entries(watch)) {
      if (!(name in marks) && document.querySelector(sel)) marks[name] = performance.timeOrigin + performance.now();
    }
  };
  new MutationObserver(check).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
})();`;

/* ------------------------------------------------------- demo cursor
   Headless Chromium paints no pointer, so a small arrow follows the real
   mouse events Playwright dispatches. It never intercepts input. */
const CURSOR_INIT = `(() => {
  if (window.top !== window) return;
  const css = \`
    #__demo-cursor { position: fixed; left: 0; top: 0; z-index: 2147483647; pointer-events: none;
      opacity: 0; transition: opacity .3s ease; will-change: transform; }
    #__demo-cursor.on { opacity: 1; }
    #__demo-cursor svg { display: block; transform-origin: 2px 2px;
      transition: transform .14s cubic-bezier(.3,.7,.4,1);
      filter: drop-shadow(0 2px 3px rgba(12,14,36,.32)); }
    #__demo-cursor.down svg { transform: scale(.84); }
    .__demo-ripple { position: fixed; width: 40px; height: 40px; margin: -20px 0 0 -20px; border-radius: 50%;
      pointer-events: none; z-index: 2147483646; border: 2px solid rgba(255,255,255,.85);
      box-shadow: 0 0 0 1.5px rgba(75,112,226,.65); background: rgba(75,112,226,.18);
      animation: __demo-ripple .55s cubic-bezier(.2,.7,.3,1) forwards; }
    @keyframes __demo-ripple { from { transform: scale(.35); opacity: 1 } to { transform: scale(1.2); opacity: 0 } }\`;
  const install = () => {
    const style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
    const el = document.createElement('div');
    el.id = '__demo-cursor';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<svg width="22" height="28" viewBox="0 0 22 28"><path d="M2 2v19.6l4.9-4.6 3.3 7.6 3.5-1.5-3.3-7.5h6.8z" fill="#14162b" stroke="#fff" stroke-width="1.7" stroke-linejoin="round"/></svg>';
    document.body.appendChild(el);
    let off = false;
    window.__demoCursorHide = () => { off = true; el.classList.remove('on'); };
    addEventListener('mousemove', (e) => {
      el.style.transform = 'translate3d(' + (e.clientX - 2) + 'px,' + (e.clientY - 2) + 'px,0)';
      if (!off) el.classList.add('on');
    }, { capture: true, passive: true });
    addEventListener('mousedown', (e) => {
      el.classList.add('down');
      const r = document.createElement('div');
      r.className = '__demo-ripple';
      r.style.left = e.clientX + 'px';
      r.style.top = e.clientY + 'px';
      document.body.appendChild(r);
      setTimeout(() => r.remove(), 700);
    }, { capture: true, passive: true });
    addEventListener('mouseup', () => el.classList.remove('down'), { capture: true, passive: true });
  };
  if (document.body) install(); else addEventListener('DOMContentLoaded', install, { once: true });
})();`;

/* ------------------------------------------------------- human input */
class Hand {
  constructor(page) {
    this.page = page;
    this.x = VIEWPORT.width * 0.64;
    this.y = VIEWPORT.height * 0.62;
  }

  /* Re-announce the pointer after a navigation so the arrow reappears. */
  async settle() {
    await this.page.mouse.move(this.x + 1, this.y);
    await this.page.mouse.move(this.x, this.y);
  }

  /* Minimum-jerk easing along a gently bowed cubic Bezier. Duration grows
     with distance so long legs never move more than ~70px per frame. */
  async glideTo(x, y, ms) {
    const from = { x: this.x, y: this.y };
    const dx = x - from.x;
    const dy = y - from.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) return;
    const dur = ms ?? clamp(380 + dist * 0.55, 450, 1200);
    const bow = clamp(dist * 0.07, 0, 34) * (rand() < 0.5 ? -1 : 1);
    const nx = -dy / dist;
    const ny = dx / dist;
    const c1 = { x: from.x + dx * 0.28 + nx * bow, y: from.y + dy * 0.28 + ny * bow };
    const c2 = { x: from.x + dx * 0.78 + nx * bow * 0.5, y: from.y + dy * 0.78 + ny * bow * 0.5 };
    const t0 = performance.now();
    for (;;) {
      const e = Math.min(1, (performance.now() - t0) / dur);
      const s = e * e * e * (10 - 15 * e + 6 * e * e);
      const u = 1 - s;
      const px = u * u * u * from.x + 3 * u * u * s * c1.x + 3 * u * s * s * c2.x + s * s * s * x;
      const py = u * u * u * from.y + 3 * u * u * s * c1.y + 3 * u * s * s * c2.y + s * s * s * y;
      await this.page.mouse.move(px, py);
      if (e >= 1) break;
      await sleep(6);
    }
    this.x = x;
    this.y = y;
  }

  async point(locator, { fx = 0.5, fy = 0.5, ms } = {}) {
    const box = await locator.boundingBox();
    if (!box) throw new Error(`No box for ${locator}`);
    await this.glideTo(box.x + box.width * fx + between(-3, 3), box.y + box.height * fy + between(-2, 2), ms);
  }

  /* Mouse down, hold, up. Returns the moment of release (the click). */
  async press(hold = between(70, 100)) {
    await this.page.mouse.down();
    await sleep(hold);
    const t = now();
    await this.page.mouse.up();
    return t;
  }

  async click(locator, opts = {}) {
    await this.point(locator, opts);
    await sleep(opts.dwell ?? between(110, 170));
    return this.press(opts.hold);
  }

  async type(text, { min = 48, max = 96 } = {}) {
    for (const ch of text) {
      await this.page.keyboard.type(ch);
      await sleep(between(min, max));
    }
  }

  async hide() {
    await this.page.evaluate(() => window.__demoCursorHide?.());
  }
}

/* ------------------------------------------------------- capture
   CDP screencast delivers ~50-80 fps of device-pixel JPEG frames with
   swap timestamps; scenes are cut from that timeline afterwards. */
async function startCapture(page) {
  await fsp.mkdir(FRAMES, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  const writes = [];
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    const file = path.join(FRAMES, `${String(frames.length).padStart(6, '0')}.jpg`);
    frames.push({ t: metadata.timestamp ?? now(), file });
    writes.push(fsp.writeFile(file, Buffer.from(data, 'base64')));
  });
  await cdp.send('Page.startScreencast', {
    format: 'jpeg', quality: 94, maxWidth: OUT_W, maxHeight: OUT_H, everyNthFrame: 1,
  });
  return {
    frames,
    async stop() {
      await cdp.send('Page.stopScreencast').catch(() => {});
      await Promise.all(writes);
      await cdp.detach().catch(() => {});
    },
  };
}

/* ------------------------------------------------------- edit
   Each clip is resampled to constant 30 fps (latest frame at or before each
   output tick), then clips are joined with short crossfades. */
function buildClip(frames, index, { from, to, lead = 0, hold = 0, xfade = XFADE }) {
  const dir = path.join(CLIPS, String(index));
  fs.mkdirSync(dir, { recursive: true });
  let j = frames.findIndex((f) => f.t >= from);
  let n = 0;
  // Optional freeze on the first frame, as pre-roll under an opening dissolve
  for (; n < Math.round(lead * FPS); n++) {
    fs.linkSync(frames[j].file, path.join(dir, `${String(n).padStart(5, '0')}.jpg`));
  }
  const start = n;
  for (let t = from; t < to; t = from + (n - start) / FPS) {
    while (j + 1 < frames.length && frames[j + 1].t <= t) j++;
    fs.linkSync(frames[j].file, path.join(dir, `${String(n).padStart(5, '0')}.jpg`));
    n++;
  }
  // Optional freeze on the last frame, for a beat the app itself cuts short
  for (const end = n + Math.round(hold * FPS); n < end; n++) {
    fs.linkSync(frames[j].file, path.join(dir, `${String(n).padStart(5, '0')}.jpg`));
  }
  return { input: ['-framerate', String(FPS), '-i', path.join(dir, '%05d.jpg')], seconds: n / FPS, xfade };
}

function stillClip(file, seconds) {
  return { input: ['-loop', '1', '-framerate', String(FPS), '-t', String(seconds), '-i', file], seconds };
}

function render(clips) {
  const parts = clips.map((_, i) => `[${i}:v]scale=${OUT_W}:${OUT_H}:flags=lanczos,format=gbrp,setsar=1[c${i}]`);
  let last = 'c0';
  let total = clips[0].seconds;
  clips.slice(1).forEach((c, i) => {
    const out = `x${i + 1}`;
    const offset = Math.round((total - c.xfade) * FPS) / FPS;
    parts.push(`[${last}][c${i + 1}]xfade=transition=fade:duration=${c.xfade}:offset=${offset.toFixed(4)}[${out}]`);
    total += c.seconds - c.xfade;
    last = out;
  });
  parts.push(`[${last}]scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v]`);
  ffmpeg([
    ...clips.flatMap((c) => c.input),
    '-filter_complex', parts.join(';'),
    '-map', '[v]', '-r', String(FPS),
    '-c:v', 'libx264', '-preset', 'veryslow', '-tune', 'animation', '-crf', String(CRF),
    '-profile:v', 'high', '-level', '4.1', '-g', '300', '-keyint_min', String(FPS), '-pix_fmt', 'yuv420p',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-movflags', '+faststart', '-an', OUT_MP4,
  ]);
  return total;
}

/* ------------------------------------------------------- demo data
   A fictional customer with six weeks of synthetic activity, stored in the
   exact JSON shape the registration form and dashboard write themselves
   (see the header of assets/js/dashboard.js). Nothing here is real: the
   name, account number and password exist only for this recording. */
const DEMO = {
  name: 'Ananya Rao',
  accno: '402100561024',
  password: 'demo-2026',
  deposit: '25000',
};

// [days ago, time in IST, type, amount]
const HISTORY = [
  [44, '10:12', 'deposit', 40000],
  [40, '19:05', 'withdraw', 6500],
  [35, '09:30', 'deposit', 52000],
  [31, '18:40', 'withdraw', 18000],
  [27, '12:15', 'withdraw', 4250],
  [22, '09:30', 'deposit', 15000],
  [18, '20:10', 'withdraw', 7800],
  [14, '09:30', 'deposit', 52000],
  [10, '18:40', 'withdraw', 18000],
  [6, '11:05', 'deposit', 64000],
  [2, '16:20', 'withdraw', 9200],
];

function demoRecord() {
  const midnight = new Date();
  midnight.setUTCHours(0, 0, 0, 0);
  let balance = 0;
  const history = HISTORY.map(([daysAgo, time, type, amount]) => {
    const [h, m] = time.split(':').map(Number);
    balance += type === 'deposit' ? amount : -amount;
    const ts = midnight.getTime() - daysAgo * 864e5 + (h * 60 + m - 330) * 6e4; // IST is UTC+5:30
    return { timestamp: new Date(ts).toISOString(), type, amount, balanceAfter: balance };
  });
  return { name: DEMO.name, password: DEMO.password, balance, history, username: 'User' };
}

/* ------------------------------------------------------- the take */
async function record(base) {
  const browser = await chromium.launch({
    // 6 decimals: the full-precision 8/7 rounds the window up to 1681px
    args: [`--force-device-scale-factor=${SCALE.toFixed(6)}`, `--window-size=${VIEWPORT.width},${VIEWPORT.height}`],
  });
  const context = await browser.newContext({
    viewport: null,
    colorScheme: 'light',
    reducedMotion: 'no-preference',
    locale: 'en-IN',
    timezoneId: 'Asia/Kolkata',
  });
  await context.addInitScript(MARKS_INIT);
  await context.addInitScript(CURSOR_INIT);
  const page = await context.newPage();
  const hand = new Hand(page);
  const marks = {};
  const fontsReady = () => page.waitForFunction(() => document.documentElement.classList.contains('fonts-ready'));
  const sceneReady = async (name) => {
    const t = await page.waitForFunction((n) => window.__marks?.[n], name, { polling: 'raf' });
    marks[name] = (await t.jsonValue()) / 1000;
    return marks[name];
  };

  // Off camera: warm the web-font cache so no take shows a font swap,
  // then store the demo customer the way the registration form does.
  for (const p of ['dashboard.html', 'login.html', 'index.html']) {
    await page.goto(`${base}/${p}`, { waitUntil: 'networkidle' });
    await fontsReady();
  }
  const view = await page.evaluate(() => [innerWidth, innerHeight, Math.round(innerWidth * devicePixelRatio)]);
  if (view[0] !== VIEWPORT.width || view[1] !== VIEWPORT.height || view[2] !== OUT_W) {
    throw new Error(`Unexpected window ${view.join('x')}; expected ${VIEWPORT.width}x${VIEWPORT.height} at ${OUT_W}px wide`);
  }
  await page.evaluate(([key, value]) => sessionStorage.setItem(key, value), [DEMO.accno, JSON.stringify(demoRecord())]);

  // Hold a blank page in the landing page's paper colour so the first
  // captured frames match the hero's empty starting state.
  await page.setContent('<html style="background:#f3f4fc;height:100%"></html>');
  const capture = await startCapture(page);
  await sleep(600);

  /* Scene 1: the landing hero builds itself, the pointer drifts over the
     growth curve (parallax) and presses the hero's Login button, which sits
     right where the sign-in form will appear. */
  await page.goto(`${base}/index.html`, { waitUntil: 'commit' });
  const heroAt = await sceneReady('hero');
  await sleepUntil(heroAt + 1.0);
  hand.x = VIEWPORT.width - 6;
  hand.y = VIEWPORT.height * 0.78;
  await hand.settle();
  await hand.glideTo(VIEWPORT.width * 0.74, VIEWPORT.height * 0.5, 1000);
  await sleep(350);
  await hand.point(page.locator('.hero-actions a[href="./login.html"]'));
  await sleep(120);
  marks.homePress = await hand.press(200);
  await page.waitForURL('**/login.html', { waitUntil: 'commit' });

  /* Scene 2: sign in through the real form; the secure-connection line
     draws and locks before the app redirects (880ms after submit). */
  const loginAt = await sceneReady('login');
  await hand.settle();
  // Stay put until the dissolve from the hero is over (cut starts at +0.1s)
  await sleepUntil(loginAt + 0.1 + XFADE + 0.05);
  await hand.click(page.locator('#b-form #accno'), { fx: 0.3 });
  await hand.type(DEMO.accno, { min: 38, max: 70 });
  await sleep(120);
  await hand.click(page.locator('#b-form #password'), { fx: 0.3 });
  await hand.type(DEMO.password, { min: 45, max: 80 });
  await sleep(150);
  marks.signIn = await hand.click(page.locator('#b-form button.auth-submit'), { fx: 0.46 });
  await page.waitForURL('**/dashboard.html', { waitUntil: 'commit' });
  // Frame the dashboard 30px down before its entrance starts: the Deposit
  // button is then fully in shot while the inline success message stays
  // just below the fold, and nothing jolts during the count-up.
  await page.waitForLoadState('domcontentloaded');
  await page.evaluate(() => window.scrollTo({ top: 30, behavior: 'instant' }));

  /* Scene 3: the balance counts up and the chart draws, then a deposit with
     the live preview, the pill into the balance and the new chart step.
     The pointer stays hidden until it moves, so it never sits on the copy. */
  const dashAt = await sceneReady('dash');
  await sleepUntil(dashAt + 0.75);
  await hand.click(page.locator('#depositAmount'), { fx: 0.32 });
  await hand.type(DEMO.deposit, { min: 85, max: 120 });
  await sleep(260);
  await hand.click(page.locator('#depositPassword'), { fx: 0.3 });
  await hand.type(DEMO.password, { min: 45, max: 80 });
  await sleep(150);
  marks.deposit = await hand.click(page.locator('#depositSubmit'), { fx: 0.45 });
  // Follow the pill up to the balance, out from under the success toast
  await sleep(140);
  await hand.glideTo(VIEWPORT.width * 0.49, VIEWPORT.height * 0.29, 900);

  /* Scene 4: one click on the theme toggle re-tones the whole product, then
     the pointer leaves and the final frame matches the poster. */
  await sleepUntil(marks.deposit + 2.45);
  await hand.click(page.locator('[data-theme-toggle]'));
  await sleep(450);
  await hand.glideTo(hand.x - 90, hand.y + 60, 500);
  await hand.hide();
  await sleepUntil(marks.deposit + 5.3); // the toast has left by +4.0s
  marks.end = now();
  await sleep(150);
  await capture.stop();

  const posterPng = path.join(WORK, 'poster.png');
  await page.screenshot({ path: posterPng });

  await browser.close();
  return { frames: capture.frames, marks, posterPng };
}

/* ------------------------------------------------------- main */
async function main() {
  await fsp.rm(WORK, { recursive: true, force: true });
  const server = await serve(ROOT);
  const base = `http://127.0.0.1:${server.address().port}`;
  let take;
  try {
    take = await record(base);
  } finally {
    server.close();
  }
  const { frames, marks, posterPng } = take;
  await fsp.writeFile(path.join(WORK, 'take.json'), JSON.stringify({ marks, frames: frames.map((f) => f.t) }));
  const span = frames.at(-1).t - frames[0].t;
  console.log(`captured ${frames.length} frames over ${span.toFixed(1)}s (${(frames.length / span).toFixed(1)} fps)`);

  // The reel opens and closes on the poster frame, so a hover preview starts
  // and loops without a visible jump.
  const clips = [
    stillClip(posterPng, 0.3 + XFADE),
    ...[
      // Pre-roll on the landing page's first frame (nav up, headline still
      // hidden), so the dissolve finishes before the headline rises
      { from: marks.hero, lead: 0.35, to: marks.homePress + 0.02, hold: 0.4 },
      // Hold the locked "Secure" state the redirect would otherwise cut short
      { from: marks.login + 0.1, to: marks.signIn + 0.86, hold: 0.8 },
      // Shorter dissolve so the balance count-up reads from the start
      { from: marks.dash + 0.05, to: marks.end, xfade: 0.3 },
    ].map((cut, i) => buildClip(frames, i, cut)),
  ];
  const seconds = render(clips);
  console.log(`reel: ${seconds.toFixed(2)}s -> ${path.relative(ROOT, OUT_MP4)}`);

  ffmpeg(['-i', posterPng, '-vf', `scale=${OUT_W}:${OUT_H}:flags=lanczos`, '-c:v', 'libwebp', '-quality', '90', '-compression_level', '6', OUT_POSTER]);
  console.log(`poster -> ${path.relative(ROOT, OUT_POSTER)}`);

  if (!KEEP) await fsp.rm(WORK, { recursive: true, force: true });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
