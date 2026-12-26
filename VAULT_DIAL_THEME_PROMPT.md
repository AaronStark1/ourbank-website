# Prompt — “Vault Seal / Safe Dial” Dark Mode Transition

> **Target repo:** `ourbank-website` (branch: `feat/vault-dial-theme-transition`)  
> **Stack:** Plain HTML5 + CSS Custom Properties + Vanilla ES6+ JS + Vite 8  
> **Goal:** Replace the plain color cross-fade on `[data-theme-toggle]` clicks with a signature, banking-themed **“Vault Seal / Safe Dial”** transition built on the native **View Transitions API** (`document.startViewTransition()`), synchronized with a precision SVG calibration dial overlay inspired by OurBank’s Fixed Deposit vault dial and circular `.brand-mark`.

---

## Paste-Ready Prompt

```markdown
You are working inside the `ourbank-website` repository on branch `feat/vault-dial-theme-transition`. Your task is to upgrade the theme toggle transition from a plain CSS fade to a bespoke, luxury-fintech **“Vault Seal / Safe Dial”** animation across **all four pages** (`index.html`, `login.html`, `registration.html`, `dashboard.html`) by editing **only the shared assets** (`assets/css/tokens.css`, `assets/css/base.css`, `assets/js/ui.js` — plus tiny scoped rules only if genuinely needed).

### 1. Why View Transitions API (Do NOT use WebGL2 or `<foreignObject>`)
- `index.html` renders **two cross-origin CloudFront `<video>` streams** (`.ambient-video`) and a **cross-origin bento image**. SVG `<foreignObject>` snapshots cannot capture live `<video>` frames and non-CORS media taints WebGL canvases (`SecurityError`).
- `document.startViewTransition()` uses the browser's real GPU compositor snapshots, so **live `<video>`, `backdrop-filter`, gradient text, shadows, and cross-origin imagery transition smoothly at 60/120fps** with zero CORS/taint bugs, zero shader bloat, and zero new dependencies.
- **No framework or library additions.** Keep pure HTML5 + CSS + Vanilla ES6+ JS + Vite 8.

### 2. Inspect First
Before editing, briefly read:
- `assets/js/ui.js` (lines 200–250 — `OB.getTheme`, `OB.setTheme`, `initTheme`)
- `assets/css/tokens.css` (end of file — `html.theme-switching`)
- `assets/css/base.css` (`.theme-toggle` rules around lines 580–605)
- `index.html` (only to confirm the existing Fixed Deposit vault dial visual motif and `.ambient-video` elements — do not modify the FD dial or hero markup unless required)

### 3. Transition Concept & Feel: “Vault Seal / Safe Dial”
Echo OurBank's Fixed Deposit vault dial SVG and circular `.brand-mark`:
- **Light → Dark (“Locking the vault”):** From the exact center `(x, y)` of the clicked `[data-theme-toggle]` button, a crisp circular shutter expands across the entire viewport (`0px → maxRadius`), revealing the obsidian dark theme. Riding the frontier is a **machined hairline ring + calibrated SVG dial ticks** that rotate **clockwise (`0deg → +28deg`)** with a subtle emerald/violet detent glow before dissolving cleanly to zero opacity.
- **Dark → Light (“Unlocking the vault”):** Same circular aperture from the toggle button, rotating **counter-clockwise (`0deg → -28deg`)** with a crisp teal/violet daylight rim as the light paper ledger opens back up.
- **Pacing:** Decisive fintech cadence — **not** sluggish:
  - Light → Dark duration: `780ms`, easing `cubic-bezier(0.22, 1, 0.36, 1)`
  - Dark → Light duration: `740ms`, easing `cubic-bezier(0.16, 1, 0.3, 1)`
- **Keep the toggle crisp:** Give `.theme-toggle` its own `view-transition-name: theme-toggle` (only while the transition is active, or safely across pages with a single toggle) so the button stays visible above the expanding vault shutter and never smears. **Important:** disable default root cross-fade animations and prevent ghosting/double-icon artifacts by hiding `::view-transition-old(theme-toggle)` (or keeping crisp cross-fade timing) and ensuring `::view-transition-group(theme-toggle)` sits at a higher `z-index` than `::view-transition-new(root)`.

### 4. Exact Implementation Details

#### A. Design Tokens (`assets/css/tokens.css`)
Add scoped vault-dial tokens inside `:root` and `:root[data-theme="dark"]` (remember: theme flips at the start of the transition, so key the colors to the **target** theme):
```css
/* In :root (target = light / unlocking) */
--vd-dur: 740ms;
--vd-ease: cubic-bezier(0.16, 1, 0.3, 1);
--vd-rim: var(--teal-500);
--vd-rim-accent: var(--violet-500);
--vd-tick: color-mix(in srgb, var(--ink-700) 48%, transparent);
--vd-tick-major: var(--teal-600);
--vd-glow: color-mix(in srgb, var(--teal-500) 32%, transparent);

/* In :root[data-theme="dark"] (target = dark / locking) */
--vd-dur: 780ms;
--vd-ease: cubic-bezier(0.22, 1, 0.36, 1);
--vd-rim: var(--green-neon);
--vd-rim-accent: var(--violet-neon);
--vd-tick: color-mix(in srgb, var(--dk-fg) 42%, transparent);
--vd-tick-major: var(--green-neon);
--vd-glow: color-mix(in srgb, var(--violet-neon) 42%, transparent);
```

#### B. View Transition CSS & Suppressing Transition Conflicts (`assets/css/base.css`)
1. **Critical — do NOT run `.theme-switching` during a View Transition!**
   - If `html.theme-switching` or CSS `transition`s (like `.ambient-video`'s `filter` transition) run inside `document.startViewTransition`'s update callback, the "new" snapshot captures a muddy mid-transition frame.
   - Add a brief synchronous class `html.vt-capturing` applied right before mutating `data-theme` inside the `startViewTransition` callback and removed right after the callback finishes (or once `ready` resolves):
     ```css
     html.vt-capturing,
     html.vt-capturing *,
     html.vt-capturing *::before,
     html.vt-capturing *::after {
       transition: none !important;
     }
     ```
2. **View Transition pseudo-element choreography:**
   ```css
   ::view-transition-old(root),
   ::view-transition-new(root) {
     animation: none;
     mix-blend-mode: normal;
   }
   ::view-transition-old(root) { z-index: 1; }
   ::view-transition-new(root) { z-index: 2; }
   ::view-transition-group(theme-toggle) { z-index: 3; }
   ::view-transition-old(theme-toggle) { display: none; }
   ::view-transition-new(theme-toggle) { animation: none; }

   /* Toggle button sits on its own layer only when transition class is active */
   html.vt-active .theme-toggle {
     view-transition-name: theme-toggle;
   }
   ```
   *(If Safari/Chrome ever throws or clips around `backdrop-filter` on `.site-nav` during `vt-active`, verify `.site-nav` stays clean; do not break `.site-nav.is-scrolled`.)*

3. **Circular aperture animation:**
   - Animate `::view-transition-new(root)` with Web Animations API (`document.documentElement.animate(...)`, `pseudoElement: '::view-transition-new(root)'`) using the exact click origin `(x, y)` and `maxRadius`:
     - From: `clipPath: circle(0px at ${x}px ${y}px)`
     - To:   `clipPath: circle(${maxRadius}px at ${x}px ${y}px)`
     - Duration: `780` (to dark) / `740` (to light), easing matching `--vd-ease`.
   - Note: Wait for `transition.ready.then(...)` before starting the WAAPI animation on `::view-transition-new(root)` and always `.catch(() => {})` on `ready` and handle `finished.finally(...)`.

4. **Machined Vault Dial Overlay (`.vault-dial-overlay`):**
   - Lazily created once by `assets/js/ui.js` (zero HTML edits across all 4 pages!):
     - `<div class="vault-dial-overlay" aria-hidden="true">` with `position: fixed; inset: 0; pointer-events: none; z-index: 10000; overflow: hidden;`
     - Inside it, an SVG (`.vault-dial-svg`) sized to `2 * maxRadius` centered at `(x, y)` via CSS `left`/`top`/`width`/`height` + `transform: translate(-50%, -50%)` (or a clean fixed `viewBox="-100 -100 200 200"` scaled cleanly with `transform: translate(-50%, -50%) scale(...)` so lines remain crisp). Better yet: update its `width`/`height` or use `vector-effect="non-scaling-stroke"` so hairline strokes stay a razor-sharp **1.5px** across the whole expansion!
   - **Three crisp SVG layers inside `.vault-dial-svg`:**
     1. **Aperture Rim (`.vd-rim`)**: `<circle>` at radius expanding in perfect lockstep with `clipPath` (`0 → maxRadius`), `stroke: url(#vd-rim-grad)` (emerald/mint ↔ violet), `stroke-width: 1.75px`, subtle `filter: drop-shadow(0 0 10px var(--vd-glow))`.
     2. **Calibrated Dial Rotor (`.vd-rotor`)**: `<g>` containing **60 tick marks** generated cleanly by JS loop (no giant hardcoded HTML string!):
        - Major ticks every `30°` (12 ticks, slightly longer, `stroke: var(--vd-tick-major)`, `1.6px`)
        - Minor ticks every `6°` (48 ticks, shorter, `stroke: var(--vd-tick)`, `1px`)
        - Plus **4 segmented precision arcs** (dashed outer combination ring, matching the FD vault dial aesthetic)
        - Rotates **clockwise `0deg → +28deg`** when locking (→ dark), **counter-clockwise `0deg → -28deg`** when unlocking (→ light), slightly **trailing behind** the outer rim (e.g. `0.86` of radius) so it reads like a layered mechanical safe door.
     3. **Opacity Envelope:**
        - Fades in quickly (`0 → 1` over first `12%`), peaks with a subtle **detent glow** near `55–68%`, and dissolves completely to `0` by `100%` (`ease-out`) before removing `.is-active` so zero visual residue remains.
   - Make sure the SVG overlay sits **above** `::view-transition-new(root)` visually! Note: in browsers that promote `::view-transition` into the **top layer**, a normal DOM element with `z-index: 10000` renders *under* `::view-transition-new(root)`!
     - **CRITICAL ARCHITECTURE CHECK:** Test in Chromium/Safari whether `.vault-dial-overlay` renders above `::view-transition-new(root)`. To **guarantee** it renders above the View Transition top layer in **every** supporting browser, assign the overlay its own `view-transition-name: vault-dial;` (when active) OR use a second layer animated via `::view-transition-group(vault-dial)` with `z-index: 4`, OR render the dial SVG directly in the **new** snapshot excluded from clipping — wait: the cleanest, rock-solid cross-browser solution is:
       - Give `.vault-dial-overlay` `view-transition-name: vault-dial;` **while `.is-active`**, mount it in the DOM *before* `startViewTransition` (empty/hidden) so both old and new snapshots know about it — **OR even cleaner:** mount the live `.vault-dial-overlay` with a `popover="manual"` top-layer element (`overlay.showPopover()`) **after** the view transition starts, or `::view-transition-group(vault-dial) { z-index: 4; }`! Wait: `popover="manual"` isn't uniformly above `::view-transition` in all specs (View Transition sits in the top layer at the very top!). So the **most reliable pure-CSS approach** is to test and use **`::view-transition-new(root)` circular clip + subtle `box-shadow`/SVG dial via `showPopover()` OR `background`/`mask` OR `view-transition-name: vault-dial` layered above `root`** — verify visually in headless Chromium / DevTools that the rotating dial ticks and glowing rim are **clearly visible riding the expanding frontier** on top of both themes!
   - Also keep print clean: `@media print { .vault-dial-overlay { display: none !important; } }`.

#### C. Orchestration in `assets/js/ui.js`
Keep the existing public API (`OB.getTheme()`, `OB.setTheme(theme, persist = true)`) completely intact and backwards compatible! Add optional `opts` (`OB.setTheme(theme, persist = true, opts = {})` where `opts` can carry `{ origin: buttonEl, animate: true }`).

1. **Feature detection & guard:**
   - Only run the Vault Dial when **all** are true:
     - `typeof document.startViewTransition === 'function'`
     - `!OB.reduced` (`prefers-reduced-motion: no-preference`)
     - `opts.animate === true` (only on **user toggle clicks**, NOT on OS `prefers-color-scheme` auto changes and NOT on programmatic calls without intent — matching rBuild's rule!)
     - Target theme actually differs from `OB.getTheme()`
2. **State commit helper (`commitTheme(theme, persist)`):**
   - Synchronously updates `data-theme`, `localStorage` (`ob-theme`), all `[data-theme-toggle]` `aria-pressed` & `aria-label`, and `<meta name="theme-color">` (`#0d0b18` dark / `#f3f4fc` light).
3. **Click handler on `[data-theme-toggle]`:**
   - Computes target theme + passes `{ origin: btn, animate: true }`.
   - Adds a tiny tactile press detent on the button itself (optional subtle pulse class removed on `animationend`).
4. **Rapid / mid-transition click safety:**
   - Store `let activeVT = null`. If clicked while `activeVT` is running:
     - Call `activeVT.skipTransition()`
     - Cancel any running WAAPI animations on the overlay and remove active classes cleanly
     - Immediately trigger the new Vault Dial transition from the button's center.
5. **Scroll / Resize safety:**
   - Listen passively while active (`{ once: true }` or attach/detach cleanly per transition) — if `resize` or `scroll` fires mid-transition, gracefully fade out the dial overlay (`120ms`) and skip so the ring never drifts off-center from the toggle button.
6. **Fallback path:**
   - If `startViewTransition` is unavailable OR `opts.animate` is false (e.g., OS color scheme change): run the existing `.theme-switching` `380ms` CSS cross-fade cleanly.
   - If `OB.reduced` is true: call `commitTheme(theme, persist)` directly with zero animation and zero `.theme-switching` delay.
7. **Zero console errors:**
   - Wrap `activeVT.ready.catch(() => {})` and clean up `vt-active`, `vt-capturing`, overlay `.is-active`, and inline styles in `activeVT.finished.finally(...)`.
   - Never leave `pointer-events` blocked or `html.vt-capturing` stuck on the DOM.

### 5. Verification Checklist
Before finishing, verify every item:
- [ ] Run `npm run build` — zero build errors or warnings.
- [ ] Test **both directions** (Light → Dark clockwise lock, Dark → Light counter-clockwise unlock) on **all 4 pages**:
  - `index.html` (verify **both CloudFront `<video>` streams** keep playing cleanly with zero blank flash, flicker, or CORS error, and the bento image card + dark services strips transition crisply!)
  - `login.html`
  - `registration.html`
  - `dashboard.html` (verify the balance chart, dark actions panel, segmented toggle, and ledger table stay spotless!)
- [ ] **Visually verify** that the glowing aperture rim **and** rotating 60-tick combination dial are **actually visible on top of the expanding edge** (not hidden underneath the `::view-transition` top layer!). Capture mid-transition screenshots (~30% and ~65% progress) in headless Chromium if available to prove it renders cleanly.
- [ ] Test **rapid double/triple clicking** the theme toggle mid-animation — zero stuck overlay, zero console errors, final `data-theme`, `aria-pressed`, `localStorage`, and `meta[name="theme-color"]` all match the last click.
- [ ] Test **mobile viewport (390px)** and **desktop (1440px)** — circular aperture always reaches the farthest opposite corner without clipping early or creating horizontal overflow.
- [ ] Test **`prefers-reduced-motion: reduce`** — instant theme flip, zero dial overlay, zero View Transition animation.
- [ ] Test **fallback path** (e.g. mocking `document.startViewTransition = undefined`) — smoothly falls back to the existing `380ms` `.theme-switching` cross-fade.
- [ ] Confirm `localStorage` persistence works across page reloads and navigation between pages without flash of wrong theme.
- [ ] Summarize every file modified and report verification results concisely.
```

---

## Reference Map
- Shared theme engine & toggle handler: [assets/js/ui.js](assets/js/ui.js)
- Theme tokens & `.theme-switching`: [assets/css/tokens.css](assets/css/tokens.css)
- Toggle button & global UI styles: [assets/css/base.css](assets/css/base.css)
- Existing vault dial motif (Fixed Deposit SVG): [index.html](index.html)
- Pages sharing `[data-theme-toggle]`: `index.html`, `login.html`, `registration.html`, `dashboard.html`
