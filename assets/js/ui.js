/* ==========================================================================
   OurBank shared UI: nav state, mobile menu, scroll reveals, counters,
   currency formatting, toasts. No scroll listeners; IntersectionObserver only.
   Exposed as window.OB for page scripts.
   ========================================================================== */
(function () {
  'use strict';

  const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const OB = {
    get reduced() { return reducedQuery.matches; },
    easeOut: (t) => 1 - Math.pow(1 - t, 4),
  };

  /* ---------- Currency ---------- */
  OB.formatINR = function (amount, decimals = 2) {
    const n = Number(amount) || 0;
    return n.toLocaleString('en-IN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  };

  /* Render a number into digit spans so counters keep a stable width. */
  OB.renderNumber = function (el, value, opts = {}) {
    const decimals = opts.decimals ?? 0;
    const prefix = opts.prefix ?? '';
    const suffix = opts.suffix ?? '';
    const str = OB.formatINR(value, decimals);
    let html = prefix ? `<span class="pre">${prefix}</span>` : '';
    for (const ch of str) {
      html += /\d/.test(ch) ? `<span class="d">${ch}</span>` : `<span class="sep">${ch}</span>`;
    }
    if (suffix) html += `<span class="suf">${suffix}</span>`;
    el.innerHTML = html;
  };

  /* Animate a number from its current value to target. Resolves when done. */
  OB.countTo = function (el, target, opts = {}) {
    const duration = opts.duration ?? 1400;
    const decimals = opts.decimals ?? 0;
    const from = opts.from ?? (parseFloat(el.dataset.value) || 0);
    el.dataset.value = String(target);
    if (OB.reduced || duration <= 0) {
      OB.renderNumber(el, target, opts);
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const start = performance.now();
      const tick = (now) => {
        const t = Math.min(1, (now - start) / duration);
        const v = from + (target - from) * OB.easeOut(t);
        OB.renderNumber(el, t < 1 ? v : target, opts);
        if (t < 1) requestAnimationFrame(tick); else resolve();
      };
      requestAnimationFrame(tick);
    });
  };

  /* ---------- Toasts ---------- */
  let stack;
  OB.toast = function (message, tone = 'info', ms = 3600) {
    if (!stack) {
      stack = document.createElement('div');
      stack.className = 'toast-stack';
      stack.setAttribute('role', 'status');
      stack.setAttribute('aria-live', 'polite');
      document.body.appendChild(stack);
    }
    const t = document.createElement('div');
    t.className = 'toast';
    t.dataset.tone = tone;
    t.textContent = message;
    stack.appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 400); }, ms);
    return t;
  };

  /* ---------- Nav ---------- */
  function initNav() {
    const nav = document.querySelector('[data-nav]');
    if (!nav) return;
    let sentinel = document.querySelector('.nav-sentinel');
    if (!sentinel) {
      sentinel = document.createElement('div');
      sentinel.className = 'nav-sentinel';
      document.body.prepend(sentinel);
    }
    const io = new IntersectionObserver(([entry]) => {
      nav.classList.toggle('is-scrolled', !entry.isIntersecting);
    }, { threshold: 0 });
    io.observe(sentinel);

    // Adopt a dark treatment while a dark block sits under the nav bar.
    const darkBlocks = document.querySelectorAll('.dark, .site-footer, [data-nav-dark]');
    if (darkBlocks.length) {
      const under = new Set();
      const navH = () => nav.getBoundingClientRect().height || 72;
      const io2 = new IntersectionObserver((entries) => {
        entries.forEach((entry) => { if (entry.isIntersecting) under.add(entry.target); else under.delete(entry.target); });
        nav.classList.toggle('over-dark', under.size > 0);
      }, { rootMargin: `0px 0px -${Math.max(0, window.innerHeight - navH())}px 0px`, threshold: 0 });
      darkBlocks.forEach((el) => io2.observe(el));
    }

    const toggle = nav.querySelector('.nav-toggle');
    const menu = document.querySelector('.mobile-menu');
    if (toggle && menu) {
      const setOpen = (open) => {
        document.body.classList.toggle('menu-open', open);
        toggle.setAttribute('aria-expanded', String(open));
        toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
        if (open) menu.querySelector('a')?.focus({ preventScroll: true });
      };
      toggle.addEventListener('click', () => setOpen(!document.body.classList.contains('menu-open')));
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('menu-open')) { setOpen(false); toggle.focus(); } });
      menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
      window.matchMedia('(min-width: 768px)').addEventListener('change', (e) => { if (e.matches) setOpen(false); });
    }
  }

  /* ---------- Reveals ---------- */
  function initReveal() {
    const els = document.querySelectorAll('[data-reveal], .lines, .draw');
    if (!els.length) return;
    if (OB.reduced || !('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('in'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        if (el.dataset.delay) el.style.setProperty('--d', el.dataset.delay + 'ms');
        el.classList.add('in');
        el.dispatchEvent(new CustomEvent('reveal'));
        io.unobserve(el);
      });
    }, { threshold: 0.18, rootMargin: '0px 0px -8% 0px' });
    // Elements hugging the page bottom edge never clear the -8% margin; observe them plainly.
    const edge = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('in');
        entry.target.dispatchEvent(new CustomEvent('reveal'));
        edge.unobserve(entry.target);
      });
    }, { threshold: 0.05 });
    els.forEach((el) => (el.hasAttribute('data-reveal-edge') ? edge : io).observe(el));
  }

  /* ---------- Counters: [data-count="53500" data-prefix="₹" data-decimals="0" data-suffix="%"] ---------- */
  function initCounters() {
    const els = document.querySelectorAll('[data-count]');
    if (!els.length) return;
    const run = (el) => {
      const target = parseFloat(el.dataset.count);
      const opts = { decimals: parseInt(el.dataset.decimals || '0', 10), prefix: el.dataset.prefix || '', suffix: el.dataset.suffix || '', duration: parseInt(el.dataset.duration || '1600', 10), from: parseFloat(el.dataset.from || '0') };
      OB.countTo(el, target, opts);
    };
    if (OB.reduced || !('IntersectionObserver' in window)) { els.forEach(run); return; }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => { if (entry.isIntersecting) { run(entry.target); io.unobserve(entry.target); } });
    }, { threshold: 0.5 });
    els.forEach((el) => {
      const opts = { decimals: parseInt(el.dataset.decimals || '0', 10), prefix: el.dataset.prefix || '', suffix: el.dataset.suffix || '' };
      OB.renderNumber(el, parseFloat(el.dataset.from || '0'), opts);
      io.observe(el);
    });
  }

  /* ---------- Play/pause looping animations only while visible ---------- */
  OB.playWhileVisible = function (selector) {
    const els = document.querySelectorAll(selector);
    if (!els.length) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => entry.target.classList.toggle('playing', entry.isIntersecting));
    }, { threshold: 0.15 });
    els.forEach((el) => io.observe(el));
  };

  /* ---------- Pointer parallax: sets --mx/--my in [-1, 1] on the host ---------- */
  OB.pointerParallax = function (host, opts = {}) {
    if (!host || OB.reduced) return;
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    let raf = 0, x = 0, y = 0;
    const apply = () => {
      raf = 0;
      host.style.setProperty('--mx', x.toFixed(3));
      host.style.setProperty('--my', y.toFixed(3));
    };
    host.addEventListener('pointermove', (e) => {
      const r = host.getBoundingClientRect();
      x = ((e.clientX - r.left) / r.width) * 2 - 1;
      y = ((e.clientY - r.top) / r.height) * 2 - 1;
      if (!raf) raf = requestAnimationFrame(apply);
    }, { passive: true });
    host.addEventListener('pointerleave', () => { x = 0; y = 0; if (!raf) raf = requestAnimationFrame(apply); });
    if (opts.onMove) host.addEventListener('pointermove', () => opts.onMove(x, y), { passive: true });
  };

  /* ---------- Session helpers shared by auth + dashboard ---------- */
  OB.session = {
    currentAccount: () => sessionStorage.getItem('loggedInAccNo'),
    getUser: (accno) => { const d = sessionStorage.getItem(accno); return d ? JSON.parse(d) : null; },
  };

  /* ---------- Theme (data-theme on <html>; bootstrap script in <head> sets it pre-paint) ----------
     A toggle click opens the new theme through the Vault Dial: a View Transition clipped to a circle
     that grows from the button, with a calibrated dial riding its edge. Everything else (an OS scheme
     change, a plain OB.setTheme call, a browser without View Transitions) takes the 380ms
     .theme-switching cross-fade, and reduced motion flips with no animation at all. */
  const THEME_KEY = 'ob-theme';
  const THEME_COLOR = { dark: '#0d0b18', light: '#f3f4fc' };
  /* Fallbacks for the --vd-dur / --vd-ease tokens, plus the dial's turn in degrees */
  const VAULT = {
    dark: { dur: 1600, ease: 'cubic-bezier(0.35, 0.15, 0.55, 0.92)', turn: 28 },    // locking: clockwise
    light: { dur: 1500, ease: 'cubic-bezier(0.32, 0.14, 0.5, 0.92)', turn: -28 },   // unlocking: counter-clockwise
  };
  /* The aperture opens past the farthest corner by this much, so its edge is still moving when it
     leaves the screen and the old theme never lingers there while the easing settles */
  const VAULT_REACH = 1.15;
  /* The dial's levels, outermost first, the way a combination lock stacks its wheels. Sizes are in
     dial units, where 100 is the aperture rim: `r` is the ring, `gear` how far it turns for one turn
     of the first. `pick`, `seat` and `free` are fractions of the run: each level is picked up after
     the one outside it, seats with a click, then lets go and widens into the ring it sat inside. */
  const LEVELS = [
    // The calibrated dial: 60 ticks (a major every 30deg) inside four arcs, echoing the Fixed Deposit dial
    { r: 86, gear: 1, pick: 0, seat: 0.44, free: 0.5, ticks: 60, major: 5, long: 3, short: 1.5, arcs: 4, arcR: 91.5, arcGap: 9 },
    // The bolt ring: 24 ticks and eight bolts standing proud of the track
    { r: 70, gear: 1.6, pick: 0.12, seat: 0.58, free: 0.64, ticks: 24, major: 3, long: 2.2, short: 1.2, bolts: 8 },
    // The spindle: 12 ticks inside three long arcs
    { r: 54, gear: 2.25, pick: 0.24, seat: 0.72, free: 0.78, ticks: 12, major: 3, long: 2.4, short: 1.4, arcs: 3, arcR: 58.5, arcGap: 16 },
  ];
  /* Falloff of a soft band of glow, as [distance from its centre line, strength], both 0 to 1 */
  const SOFT = [[0, 1], [0.18, 0.82], [0.38, 0.46], [0.6, 0.17], [0.8, 0.04], [1, 0]];
  const TAU = Math.PI * 2;
  const root = document.documentElement;
  const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
  let dial = null;    // overlay nodes, built on first use
  let vault = null;   // the dial run in flight, if any
  let held = null;    // toggle whose hover look is pinned while a run keeps the pointer off the page

  OB.getTheme = () => root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';

  function syncToggles(theme) {
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(theme === 'dark'));
      btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    });
  }

  /* The whole state change, synchronously: attribute, storage, toggle state, browser chrome colour. */
  function commitTheme(theme, persist) {
    root.setAttribute('data-theme', theme);
    if (persist) { try { localStorage.setItem(THEME_KEY, theme); } catch (_) { /* storage blocked */ } }
    syncToggles(theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_COLOR[theme]);
  }

  /* Commit with every CSS transition frozen and style flushed before the freeze lifts, so whatever is
     snapshotted next holds the settled theme and never a frame from the middle of a colour fade. */
  function commitFrozen(theme, persist) {
    root.classList.add('vt-capturing');
    try {
      commitTheme(theme, persist);
      void root.offsetWidth;
    } finally {
      root.classList.remove('vt-capturing');
    }
  }

  /* Tactile detent: the new glyph clicks round one notch. CSS takes the direction from data-theme. */
  function detent(btn) {
    if (!btn || OB.reduced || !btn.matches('[data-theme-toggle]') || !btn.getClientRects().length) return;
    btn.classList.remove('is-detent');
    void btn.offsetWidth;   // restart the keyframes on a rapid second press
    btn.classList.add('is-detent');
  }

  const toMs = (value, fallback) => {
    const n = parseFloat(value);
    if (!Number.isFinite(n)) return fallback;
    return /ms\s*$/.test(value) ? n : n * 1000;
  };
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const easeInOut = (x) => x * x * (3 - 2 * x);
  const easeOut = (x) => 1 - (1 - x) * (1 - x);
  const backOut = (x) => 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2;   // runs past, then settles

  /* The dial is a single canvas, built once and redrawn each frame from the aperture's own clock.
     A canvas keeps a frame down to a few dozen strokes; the same dial as animated SVG had every
     element restyled and the whole viewport repainted per frame, which halved the frame rate. */
  function ensureDial() {
    if (dial) return dial;
    const host = document.createElement('div');
    host.className = 'vault-dial-overlay';
    host.setAttribute('aria-hidden', 'true');
    const canvas = document.createElement('canvas');
    canvas.className = 'vault-dial-canvas';
    host.appendChild(canvas);
    document.body.appendChild(host);
    const probe = document.createElement('canvas');   // one pixel, for reading a colour's channels
    probe.width = probe.height = 1;
    dial = { host, canvas, ctx: canvas.getContext('2d'), probe: probe.getContext('2d', { willReadFrequently: true }) };
    return dial;
  }

  /* The --vd-* colour tokens of the theme now showing, resolved to plain colours a canvas can take */
  function dialColours() {
    const out = {};
    [['rim', '--vd-rim'], ['accent', '--vd-rim-accent'], ['tick', '--vd-tick'], ['major', '--vd-tick-major'], ['glow', '--vd-glow']].forEach(([key, token]) => {
      dial.host.style.color = `var(${token})`;
      out[key] = getComputedStyle(dial.host).color;
    });
    dial.host.style.color = '';
    // The glow is drawn as gradients that fade to nothing, which needs its channels apart from its alpha
    dial.probe.clearRect(0, 0, 1, 1);
    dial.probe.fillStyle = out.glow;
    dial.probe.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = dial.probe.getImageData(0, 0, 1, 1).data;
    out.glow = `${r}, ${g}, ${b}`;
    out.glowAlpha = a / 255;
    return out;
  }

  /* One frame of the dial. `t` is how far through the run we are and `p` how far open the aperture
     is (t through the aperture's easing), both 0 to 1. */
  function drawDial(run, t, p) {
    const { ctx, canvas } = dial;
    const g = run.geo;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Envelope: in over the first 6%, held, then dissolved to nothing by the end
    const env = clamp01(t / 0.06) * (t > 0.84 ? 1 - easeOut(clamp01((t - 0.84) / 0.16)) : 1);
    const rad = g.r0 + (g.r1 - g.r0) * p;
    if (env <= 0 || rad < 0.5) return;
    ctx.setTransform(g.dpr, 0, 0, g.dpr, run.x * g.dpr, run.y * g.dpr);
    const c = g.colours;
    const pen = (width, colour, alpha) => { ctx.lineWidth = width; ctx.strokeStyle = colour; ctx.globalAlpha = alpha; };
    const ring = (r) => { ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); };
    // A soft band of glow on radius `r`, fading to nothing `half` px either side of it
    const band = (r, half, strength) => {
      const inner = Math.max(0, r - half), outer = r + half;
      const fade = ctx.createRadialGradient(0, 0, inner, 0, 0, outer);
      const mid = (r - inner) / (outer - inner);
      SOFT.forEach(([d, k]) => {
        const stop = `rgba(${c.glow}, ${Math.min(1, c.glowAlpha * strength * k)})`;
        fade.addColorStop(mid + d * (1 - mid), stop);
        if (d) fade.addColorStop(mid - d * mid, stop);
      });
      pen(outer - inner, fade, 1);
      ring((inner + outer) / 2);
    };
    // `count` strokes round the dial from radius `from` to radius `to`, skipping those `pick` refuses
    const spokes = (count, turn, from, to, pick) => {
      ctx.beginPath();
      for (let i = 0; i < count; i += 1) {
        if (pick && !pick(i)) continue;
        const a = (i + turn) * TAU / count - TAU / 4;
        const x = Math.cos(a), y = Math.sin(a);
        ctx.moveTo(x * from, y * from);
        ctx.lineTo(x * to, y * to);
      }
      ctx.stroke();
    };

    // The aperture's edge: a soft halo, the hairline rim that sits exactly on the clip, the bezel inside it
    ctx.lineCap = 'butt';
    band(rad, 17, env * 1.15);
    const sheen = ctx.createLinearGradient(-rad, -rad, rad, rad);
    sheen.addColorStop(0, c.rim); sheen.addColorStop(0.5, c.accent); sheen.addColorStop(1, c.rim);
    pen(1.75, sheen, env); ring(rad);
    pen(1, c.rim, env * 0.4); ring(rad * 0.965);

    LEVELS.forEach((lv, i) => {
      if (t <= lv.pick) return;
      // Picked up, swept most of the way, then the last few degrees seat with a sprung click
      const sweepEnd = lv.seat - 0.1;
      const turned = t < sweepEnd ? 0.88 * easeInOut((t - lv.pick) / (sweepEnd - lv.pick))
        : t < lv.seat ? 0.88 + 0.12 * backOut((t - sweepEnd) / 0.1) : 1;
      // Fades in as it is picked up, holds while it turns, then lets go into the ring outside it
      const gone = easeInOut(clamp01((t - lv.free) / 0.2));
      const alpha = env * clamp01((t - lv.pick) / 0.1) * (1 - gone);
      // The track flares as the level seats
      const flare = t < lv.seat + 0.01 ? clamp01((t - lv.seat + 0.08) / 0.09) ** 2 : 1 - easeOut(clamp01((t - lv.seat - 0.01) / 0.12));
      const u = rad / 100;   // pixels to a dial unit
      if (flare > 0.01) { ctx.lineCap = 'butt'; band(lv.r * u, 16, env * flare); }
      if (alpha <= 0.004) return;
      const k = u * (1 + ((i ? LEVELS[i - 1].r : 100) / lv.r - 1) * gone);
      const r = lv.r * k;
      ctx.save();
      ctx.rotate(g.turn * lv.gear * turned * Math.PI / 180);
      ctx.lineCap = 'butt';
      pen(1, c.tick, alpha); ring(r);
      spokes(lv.ticks, 0, r, r - lv.short * k, (n) => n % lv.major !== 0);
      pen(1.6, c.major, alpha); spokes(lv.ticks, 0, r, r - lv.long * k, (n) => n % lv.major === 0);
      ctx.lineCap = 'round';
      if (lv.bolts) { pen(3, c.major, alpha); spokes(lv.bolts, 0.5, r + 1.4 * k, r + 4.4 * k); }
      if (lv.arcs) {
        pen(1.5, c.accent, alpha * 0.85);
        const gap = lv.arcGap * Math.PI / 180, span = TAU / lv.arcs;
        ctx.beginPath();
        for (let q = 0; q < lv.arcs; q += 1) {
          const from = q * span + gap - TAU / 4, to = (q + 1) * span - gap - TAU / 4;
          ctx.moveTo(Math.cos(from) * lv.arcR * k, Math.sin(from) * lv.arcR * k);
          ctx.arc(0, 0, lv.arcR * k, from, to);
        }
        ctx.stroke();
      }
      ctx.restore();
    });
    ctx.globalAlpha = 1;
  }

  /* Leave no trace of a run: commit if its callback never got to, stop every animation, drop classes. */
  function clearVault(run) {
    if (run.done) return;
    run.done = true;
    run.unwatch();
    clearTimeout(run.fadeTimer);
    if (!run.committed) { run.committed = true; commitFrozen(run.theme, run.persist); }
    cancelAnimationFrame(run.raf);
    if (run.clip) run.clip.cancel();
    dial.host.getAnimations().forEach((a) => a.cancel());
    dial.host.classList.remove('is-active');
    dial.canvas.width = dial.canvas.height = 0;   // wipes the last frame and hands its memory back
    if (run.btn) run.btn.classList.remove('vd-origin');
    if (vault === run) {
      vault = null;
      root.classList.remove('vt-active', 'vt-capturing');
    }
  }

  /* A run cut short (a resize, a press elsewhere, the browser skipping it) leaves the dial mid-sweep. End the
     transition and fade the dial over 120ms as an ordinary fixed layer, so it neither pops nor drifts. */
  function fadeVault(run) {
    if (run.done || run.fading) return;
    run.fading = true;
    run.unwatch();
    try { run.vt.skipTransition(); } catch (_) { /* already over */ }
    cancelAnimationFrame(run.raf);   // the dial holds its last frame while it fades
    if (run.clip) run.clip.cancel();
    const out = dial.host.animate({ opacity: [1, 0] }, { duration: 120, easing: 'ease-out', fill: 'forwards' });
    out.finished.then(() => clearVault(run), () => {});
    run.fadeTimer = setTimeout(() => clearVault(run), 240);
  }

  /* A newer theme change supersedes the run in flight: finish it now, with no fade. */
  function endVault() {
    const run = vault;
    if (!run) return;
    try { run.vt.skipTransition(); } catch (_) { /* never started, or already over */ }
    clearVault(run);
  }

  /* Runs once the snapshots exist: open the aperture and drive the dial on the same clock. */
  function openAperture(run) {
    if (run.done || vault !== run) return;
    try {
      const spec = VAULT[run.theme];
      const tokens = getComputedStyle(root);
      const duration = toMs(tokens.getPropertyValue('--vd-dur'), spec.dur);
      const easing = tokens.getPropertyValue('--vd-ease').trim() || spec.ease;

      // The aperture is clipped in the transition root's space, which on phones is taller than the
      // layout viewport and starts above it (it runs under the URL bar). The dial's own group shows
      // where the layout viewport sits inside that space, so the clip can share the dial's centre.
      const vw = window.innerWidth, vh = window.innerHeight;
      let dx = 0, dy = 0, w = vw, h = vh;
      try {
        const at = new DOMMatrixReadOnly(getComputedStyle(root, '::view-transition-group(vault-dial)').transform);
        const space = getComputedStyle(root, '::view-transition-group(root)');
        const sw = parseFloat(space.width), sh = parseFloat(space.height);
        if (Math.abs(at.e) <= vw / 2 && Math.abs(at.f) <= vh / 2) { dx = at.e; dy = at.f; }
        w = sw >= vw && sw <= vw * 1.5 ? sw : vw + dx;
        h = sh >= vh && sh <= vh * 1.5 ? sh : vh + dy;
      } catch (_) { /* no pseudo-element styles: the layout viewport is the best estimate */ }
      const cx = run.x + dx, cy = run.y + dy;
      const reach = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy));
      // From the button's own edge, so the press answers at once, to well past the farthest corner
      const r0 = Math.min(run.r, reach), r1 = Math.ceil(reach * VAULT_REACH);

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      dial.canvas.width = Math.round(vw * dpr);
      dial.canvas.height = Math.round(vh * dpr);
      run.geo = { dpr, r0, r1, turn: spec.turn, colours: dialColours() };
      run.clip = root.animate(
        { clipPath: [`circle(${r0}px at ${cx}px ${cy}px)`, `circle(${r1}px at ${cx}px ${cy}px)`] },
        { duration, easing, fill: 'forwards', pseudoElement: '::view-transition-new(root)' },
      );
      // The dial reads the aperture animation each frame, so the rim cannot leave the clip's edge
      const frame = () => {
        if (run.done || run.fading) return;
        const timing = run.clip.effect.getComputedTiming();
        const t = clamp01((run.clip.currentTime || 0) / duration);
        run.t = t;
        drawDial(run, t, timing.progress == null ? t : timing.progress);
        run.raf = requestAnimationFrame(frame);
      };
      frame();

      // A scroll leaves the geometry intact, so the run just hurries to its end. A resize does not.
      const hurry = () => { if (run.clip.playbackRate === 1) run.clip.updatePlaybackRate(3.5); };
      const disturb = () => fadeVault(run);
      window.addEventListener('scroll', hurry, { passive: true });
      window.addEventListener('resize', disturb, { passive: true });
      run.unwatch = () => {
        window.removeEventListener('scroll', hurry);
        window.removeEventListener('resize', disturb);
      };
    } catch (_) {
      try { run.vt.skipTransition(); } catch (__) { /* already over */ }
    }
  }

  function runVault(theme, persist, origin) {
    endVault();
    clearTimeout(OB._themeTimer);
    root.classList.remove('theme-switching');   // a cross-fade must never be caught in a snapshot

    const btn = origin instanceof Element ? origin : document.querySelector('[data-theme-toggle]');
    const box = btn ? btn.getBoundingClientRect() : null;
    const shown = !!box && box.width > 0 && box.height > 0;
    const run = {
      theme, persist, btn,
      x: shown ? box.left + box.width / 2 : window.innerWidth / 2,
      y: shown ? box.top + box.height / 2 : window.innerHeight / 2,
      r: shown ? Math.min(box.width, box.height) / 2 : 0,
      committed: false, done: false, fading: false, t: 0,
      vt: null, clip: null, geo: null, raf: 0, fadeTimer: 0, unwatch() {},
    };
    const { host } = ensureDial();   // in the DOM, hidden, before the old snapshot is taken
    vault = run;
    if (btn) btn.classList.add('vd-origin');
    // The page under a transition cannot be hovered, so a toggle under the pointer would drop its
    // hover look for the length of the run and take it back afterwards. Pin it until the pointer moves.
    if (btn && btn !== held && btn.matches(':hover')) {
      if (held) held.classList.remove('vd-held');
      held = btn;
      btn.classList.add('vd-held');
    }
    root.classList.add('vt-active');

    try {
      run.vt = document.startViewTransition(() => {
        if (run.committed) return;   // superseded: clearVault has already committed this theme
        run.committed = true;
        commitFrozen(theme, persist);
        if (vault !== run) return;
        host.classList.add('is-active');
        detent(btn);
      });
    } catch (_) {
      clearVault(run);
      return;
    }
    run.vt.ready.then(() => openAperture(run), () => { /* skipped before it could animate */ });
    if (run.vt.updateCallbackDone) run.vt.updateCallbackDone.catch(() => {});
    run.vt.finished.catch(() => {}).then(() => {
      if (run.done || run.fading) return;
      // Ended early by the browser while the dial was still sweeping: fade it, do not pop it
      if (run.geo && run.t < 0.97) fadeVault(run); else clearVault(run);
    });
  }

  /* opts.animate asks for the Vault Dial and is set only by a toggle click; opts.origin is the element
     the aperture opens from. Without it, or without support, the theme cross-fades as before. */
  OB.setTheme = function (theme, persist = true, opts = {}) {
    const next = theme === 'dark' ? 'dark' : 'light';
    const o = opts || {};
    const current = vault ? vault.theme : OB.getTheme();
    if (o.animate === true && next !== current && !OB.reduced && typeof document.startViewTransition === 'function') {
      runVault(next, persist, o.origin);
      return;
    }
    endVault();
    clearTimeout(OB._themeTimer);
    if (OB.reduced) {
      root.classList.remove('theme-switching');
      commitTheme(next, persist);
      return;
    }
    root.classList.add('theme-switching');
    commitTheme(next, persist);
    if (o.animate === true) detent(o.origin instanceof Element ? o.origin : null);
    OB._themeTimer = setTimeout(() => root.classList.remove('theme-switching'), 420);
  };

  function initTheme() {
    let stored = null;
    try { stored = localStorage.getItem(THEME_KEY); } catch (_) { /* storage blocked */ }
    if (!root.hasAttribute('data-theme')) root.setAttribute('data-theme', stored || (darkQuery.matches ? 'dark' : 'light'));
    root.classList.remove('theme-switching');
    syncToggles(OB.getTheme());
    // The markup ships the light chrome colour; match it to a dark theme restored from storage
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', THEME_COLOR[OB.getTheme()]);
    document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        // A run in flight may not have flipped data-theme yet, so toggle from where it is heading
        const current = vault ? vault.theme : OB.getTheme();
        OB.setTheme(current === 'dark' ? 'light' : 'dark', true, { origin: btn, animate: true });
      });
      btn.addEventListener('animationend', (e) => { if (e.animationName === 'vd-detent') btn.classList.remove('is-detent'); });
    });
    // While a view transition runs, the page sits under the transition layer and the browser sends
    // every click to <html>. Hand one that lands on a toggle back to it, so a second press mid-run
    // still counts. Keyboard presses reach the focused element directly and never come through here.
    const letGo = () => {
      if (!held || vault) return;
      held.classList.remove('vd-held');
      held = null;
    };
    document.addEventListener('pointermove', letGo, { passive: true });
    document.addEventListener('pointerdown', letGo, { passive: true });
    document.addEventListener('click', (e) => {
      if (!vault || e.target !== root) return;
      const hit = [...document.querySelectorAll('[data-theme-toggle]')].find((btn) => {
        const b = btn.getBoundingClientRect();
        return e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom;
      });
      if (hit) { hit.click(); return; }
      // Any other press ends the show at once and goes to whatever it was aimed at, so the page is
      // never held back by the dial
      const run = vault;
      fadeVault(run);
      const aimed = document.elementFromPoint(e.clientX, e.clientY);
      if (!aimed || aimed === root || aimed === document.body) return;
      if (typeof aimed.focus === 'function') aimed.focus({ preventScroll: true });
      aimed.click();
    });
    darkQuery.addEventListener('change', (e) => {
      let s = null; try { s = localStorage.getItem(THEME_KEY); } catch (_) {}
      if (!s) OB.setTheme(e.matches ? 'dark' : 'light', false);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    initNav();
    initReveal();
    initCounters();
    document.documentElement.classList.add('js');
    (document.fonts?.ready || Promise.resolve()).then(() => document.documentElement.classList.add('fonts-ready'));
  });

  window.OB = OB;
})();
