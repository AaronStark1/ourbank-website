# Prompt — Amalgamate Halo Motion & Layout into OurBank

> **Target repo:** `ourbank-website` (plain HTML5 + CSS Custom Properties + Vanilla ES6+ JS + Vite 8)  
> **Goal:** Seamlessly integrate the **Halo / USD Halo** landing-page motion system, rounded media frames, dual infinite marquees, arrow-circle pill CTAs, bento feature cards, and ambient video showcase into **OurBank** using **OurBank's existing design tokens, dual light/dark theme engine, typography, and zero-framework architecture**.

---

## Paste-Ready Prompt

```markdown
You are working inside the `ourbank-website` repository. Your task is to seamlessly integrate the premium fintech **animations, spatial framing, marquee loops, button micro-interactions, bento card layout, and ambient video showcase** inspired by the Halo landing-page design into **OurBank** (`index.html`, `assets/css/tokens.css`, `assets/css/base.css`, `assets/css/home.css`, `assets/js/home.js`, and `assets/js/ui.js` where needed).

### 1. Hard Architectural Constraints (Do NOT violate)
- **No framework migration.** Keep this repository as **plain HTML5 + CSS Custom Properties + Vanilla ES6+ JS + Vite 8**. Do **not** add React, TypeScript, Tailwind CSS, `lucide-react`, or any external UI/animation libraries.
- **No `/fonts/tt-norms-pro-*.woff2`.** Those files do not exist in this repo. Keep OurBank's loaded Google Fonts and CSS variables:
  - `--font-display`: `"Bricolage Grotesque", "Instrument Sans", system-ui, sans-serif`
  - `--font-text`: `"Instrument Sans", system-ui, -apple-system, "Segoe UI", sans-serif`
  - `--font-mono`: `"Geist Mono", ui-monospace, "SF Mono", Menlo, monospace`
  - Adopt the tight, modern fintech heading feel by keeping negative tracking (`-0.04em` on hero/use-mode titles, `-0.03em` on section headings, `-0.02em` on card titles) and capping heading weight at `600` (semibold/medium editorial feel; avoid `700`–`800` except small brand mark if already styled).
- **Use inline `<svg>` icons** matching the existing `btn-arrow` convention (`viewBox="0 0 24 24"`, `stroke="currentColor"`, `stroke-linecap="round"`, `stroke-linejoin="round"`). Do not import `lucide-react`.
- **Keep OurBank's identity primary.** Retain OurBank's `.brand-mark` SVG, brand name, `₹` currency formatting, `7.00% p.a.` messaging, existing links (`./registration.html`, `./login.html`, `#services`), and **do not break** `login.html`, `registration.html`, `dashboard.html`, `sessionStorage` data shapes, or the `window.OB` API.
- **No scroll event listeners.** Follow repo convention: use `IntersectionObserver` (extending `OB.playWhileVisible`), CSS `animation-timeline: view()` (with `@supports`), and GPU-composited properties only (`transform`, `opacity`, `clip-path`, `stroke-dashoffset`).
- **Dual-theme parity is mandatory.** Every new surface, scrim, marquee item, glass circle, button, and card must pass WCAG AA contrast in **both** `:root` (light theme) and `:root[data-theme="dark"]` (dark theme). Never hardcode `#F5F5F5`, `#000`, or `#2B2644` where an OurBank token or dual-theme custom property belongs.
- **Reduced motion & offline resilience.** Honour `@media (prefers-reduced-motion: reduce)` everywhere (stop marquees, disable video autoplay/motion or fall back cleanly to static gradients, remove parallax/lifts). Ensure external video/image URLs degrade gracefully to OurBank's existing radial glow gradients if offline or blocked.

---

### 2. Design Token & Theme Amalgamation (`assets/css/tokens.css`)

Map every Halo visual value directly onto OurBank's existing dual-theme palette. **Do not replace** existing `--ink-*`, `--violet-*`, `--teal-*`, `--mint-*`, `--green-*`, `--coral-*`, or `--dk-*` tokens — extend `tokens.css` with scoped tokens for the new frames, scrims, and radii:

| Halo reference | OurBank light (`:root`) | OurBank dark (`:root[data-theme="dark"]`) | Usage |
| --- | --- | --- | --- |
| Page bg `#F5F5F5` | `var(--paper)` (`#f3f4fc`) + `var(--page-glow)` | `var(--paper)` (`#0d0b18`) + `var(--page-glow)` | Seamless page canvas |
| Card dark `#2B2644` | `var(--dk-bg-2)` (`#1e2749`) with `var(--dk-glow)` & `1px solid var(--dk-line)` | `var(--dk-bg-2)` (`#181538`) / `#211d4a` (`--dk-bg-3`) with `var(--dk-glow)` | Info bento Cards 2 & 3 (mirrors Halo's deep plum-indigo naturally inside OurBank's palette) |
| Primary text `black` | `var(--fg-strong)` (`#0e1327`) / `var(--fg)` (`#151b33`) | `var(--fg-strong)` (`#ffffff`) / `var(--fg)` (`#eef0fb`) | Display headings, active links |
| Muted text `black/70`, `/60`, `/50` | `var(--fg-muted)` / `var(--fg-soft)` / `color-mix(in srgb, var(--fg) 52%, transparent)` | `var(--fg-muted)` / `var(--fg-soft)` / `color-mix(in srgb, var(--fg) 52%, transparent)` | Leads, eyebrows, marquee marks |
| On-dark text `white`, `white/60` | `var(--dk-fg)` (`#f0f1f8`) / `var(--dk-fg-muted)` (`#b4bbd8`) | `var(--dk-fg)` (`#f2f3fc`) / `var(--dk-fg-muted)` (`#b8bddc`) | Bento dark cards & dark overlays |
| Primary CTA `bg-black text-white` | `var(--grad-violet)` + `var(--glow-violet)` + white circle arrow | `var(--grad-violet)` + `var(--glow-violet)` + `var(--dk-fg)` circle arrow | `.btn-pill-arrow` ("Open an account", "Discover it") |
| Emerald accents (keep OurBank signature) | `--text-green` (`#047857`), `--grad-text-green`, `--green-tint` | `--text-green` (`#34d399`), `--grad-text-green-dk`, `--green-tint` | Eyebrow badges, `you.`, growth metrics, currency symbols |

Add these new tokens to `assets/css/tokens.css`:
```css
/* In :root (light) */
--r-card: 16px;      /* Halo rounded-2xl media & bento frames */
--r-showcase: 24px;  /* Halo rounded-3xl use-mode video card */
--hero-video-scrim:
  linear-gradient(105deg, color-mix(in srgb, var(--paper) 88%, transparent) 0%, color-mix(in srgb, var(--paper) 62%, transparent) 52%, color-mix(in srgb, var(--violet-100) 28%, transparent) 100%),
  radial-gradient(60% 55% at 85% 15%, color-mix(in srgb, var(--violet-400) 22%, transparent), transparent 70%),
  radial-gradient(45% 40% at 5% 95%, color-mix(in srgb, var(--mint-500) 16%, transparent), transparent 100%);
--hero-video-filter: saturate(0.95) brightness(1.02);
--bento-img-scrim: linear-gradient(180deg, color-mix(in srgb, var(--paper) 74%, transparent) 0%, color-mix(in srgb, var(--paper) 22%, transparent) 46%, color-mix(in srgb, var(--paper) 82%, transparent) 100%);
--showcase-scrim: linear-gradient(180deg, color-mix(in srgb, var(--paper) 86%, transparent) 0%, color-mix(in srgb, var(--paper) 54%, transparent) 42%, color-mix(in srgb, var(--violet-100) 24%, transparent) 100%);
--glass-circle-bg: color-mix(in srgb, #ffffff 80%, transparent);
--glass-circle-bg-hover: #ffffff;
--glass-circle-fg: var(--ink-900);
--marquee-fade: linear-gradient(90deg, transparent 0%, #000 10%, #000 90%, transparent 100%);

/* In :root[data-theme="dark"] */
--hero-video-scrim:
  linear-gradient(105deg, color-mix(in srgb, var(--paper) 92%, transparent) 0%, color-mix(in srgb, var(--paper) 74%, transparent) 54%, color-mix(in srgb, var(--dk-bg-3) 56%, transparent) 100%),
  radial-gradient(65% 60% at 85% 10%, color-mix(in srgb, var(--violet-500) 32%, transparent), transparent 70%),
  radial-gradient(45% 40% at 5% 95%, color-mix(in srgb, var(--green-neon) 14%, transparent), transparent 100%);
--hero-video-filter: brightness(0.32) saturate(1.15) contrast(1.08);
--bento-img-scrim: linear-gradient(180deg, color-mix(in srgb, var(--dk-bg) 82%, transparent) 0%, color-mix(in srgb, var(--dk-bg) 38%, transparent) 46%, color-mix(in srgb, var(--dk-bg) 88%, transparent) 100%);
--showcase-scrim: linear-gradient(180deg, color-mix(in srgb, var(--dk-bg) 90%, transparent) 0%, color-mix(in srgb, var(--dk-bg) 62%, transparent) 48%, color-mix(in srgb, var(--dk-bg-3) 34%, transparent) 100%);
--glass-circle-bg: color-mix(in srgb, var(--dk-bg-2) 72%, transparent);
--glass-circle-bg-hover: var(--dk-fg);
--glass-circle-fg: var(--dk-fg);
```

*(Ensure that on dark hover of `.glass-circle-link`, the arrow icon flips cleanly to `var(--ink-900)` when the circle background flips to `var(--dk-fg)`.)*

Also ensure the existing dark-block luminous green override in `assets/css/home.css` applies to any new dark bento cards (e.g. `.bento-card--dark`) so emerald accents remain WCAG AA in light mode too:
```css
:root:not([data-theme="dark"]) :is(.dark, .site-footer, .bento-card--dark) {
  --text-green: var(--green-neon);
  --text-green-strong: var(--green-neon);
  --grad-text-green: var(--grad-text-green-dk);
  --green-tint: color-mix(in srgb, var(--green-neon) 16%, transparent);
  --green-ring: color-mix(in srgb, var(--green-neon) 32%, transparent);
}
```

---

### 3. Reusable Component Primitives (`assets/css/base.css`)

#### A. Trailing Arrow-Circle Pill Button (`.btn-pill-arrow`)
Fuse Halo's iconic rounded pill CTA (tight trailing white circle with arrow icon) with OurBank's `.btn` hover fill, lift, and glow:
- `padding: 0.4rem 0.45rem 0.4rem 1.75rem;` (for `.btn-lg`: `0.45rem 0.5rem 0.45rem 2rem;`)
- `gap: 0.9rem;`
- Trailing `.btn-circle`: `display: inline-grid; place-items: center; width: 2.35rem; height: 2.35rem; border-radius: var(--r-pill); background: #fff; color: var(--ink-900); flex: none; transition: transform var(--dur) var(--ease-out), background-color var(--dur-fast);`
  - Inside dark theme, keep `#fff` or `var(--dk-fg)` with `color: var(--ink-900)` for crisp contrast against the violet gradient pill.
  - On `.btn-pill-arrow:hover .btn-circle`: subtle `transform: scale(1.06);` while `.btn-arrow` nudges `transform: translateX(3px);` (compose transforms cleanly on the circle and arrow separately).
  - For `.btn-light.btn-pill-arrow`: invert circle to `background: var(--ink-900); color: var(--dk-fg);`.

#### B. Glassmorphic Leading-Circle Link (`.circle-link`)
Halo's "Know more" pattern for the Use Modes video card:
- `display: inline-flex; align-items: center; gap: 0.75rem; font-weight: 600; text-decoration: none; color: var(--fg-strong);`
- Leading `.circle-link-icon`: `width: 2.25rem; height: 2.25rem; border-radius: var(--r-pill); display: inline-grid; place-items: center; background: var(--glass-circle-bg); border: 1px solid var(--line); color: var(--glass-circle-fg); -webkit-backdrop-filter: blur(12px); backdrop-filter: blur(12px); transition: background-color 200ms ease, color 200ms ease, border-color 200ms ease, transform var(--dur) var(--ease-out);`
- On hover/focus-visible: background transitions to `var(--glass-circle-bg-hover)`, icon flips to `var(--ink-900)` in dark mode, arrow shifts `translateX(3px)`.

#### C. Reusable Infinite Marquee Track (`.marquee`)
- Container: `overflow: hidden; width: 100%; -webkit-mask-image: var(--marquee-fade); mask-image: var(--marquee-fade);`
- Track: `.marquee-track { display: flex; align-items: center; width: max-content; will-change: transform; animation: marquee-scroll var(--marquee-dur, 22s) linear infinite; animation-play-state: paused; }`
- Driven by OurBank's existing `OB.playWhileVisible('[data-loop]')` convention: `.marquee.playing .marquee-track { animation-play-state: running; }`
- Pause cleanly on pointer hover & keyboard focus: `.marquee:hover .marquee-track, .marquee:focus-within .marquee-track { animation-play-state: paused; }`
- Keyframe:
  ```css
  @keyframes marquee-scroll {
    from { transform: translate3d(0, 0, 0); }
    to   { transform: translate3d(-50%, 0, 0); }
  }
  ```
- Optional reverse direction modifier: `.marquee--reverse .marquee-track { animation-direction: reverse; }`
- Duplicate item markup twice inside `.marquee-track`. Mark the **second** copy's wrapper with `aria-hidden="true"` so screen readers read each name once.
- Under `@media (prefers-reduced-motion: reduce)`: disable animation, remove mask fade, and wrap items cleanly (`flex-wrap: wrap; width: 100%; gap: 0.75rem 1.75rem;`).

---

### 4. Section-by-Section Choreography & Amalgamation (`index.html` + `assets/css/home.css`)

Keep OurBank's existing `<header>`, mobile drawer, and `<footer>` intact, and choreograph the homepage sections in this seamless flow:

#### 0. Header / Navigation (Enhanced `.site-nav`)
- Start transparent over the top of the inset hero frame (just like Halo), smoothly transitioning to frosted glass (`--nav-bg` + `backdrop-filter: saturate(140%) blur(14px)` + sliding hairline `::after`) when scrolled past `.nav-sentinel`.
- On desktop (`>= 768px`), optionally add smooth-scroll anchor links centered in the bar (`Highlights` → `#meet`, `Flow` → `#flow`, `Use modes` → `#modes`, `Services` → `#services`) with `transition: color 200ms ease`, muted `var(--fg-muted)` → `var(--fg-strong)` on hover, keeping `Register`, `Login` pill CTA, `.theme-toggle`, and `.nav-toggle` intact on the right.
- Keep `Register`, `Login`, and `Services` inside `.mobile-menu` and add `Use modes` if you add the section link.

#### 1. Hero — Inset Rounded Media Frame + Existing Growth Visualization
- Wrap the hero content inside an **inset rounded card** (`margin: calc(var(--nav-h) + 0.25rem) clamp(0.75rem, 2vw, 1.5rem) 1.5rem; border-radius: var(--r-card); overflow: hidden; min-height: min(calc(100dvh - 6rem), 840px); border: 1px solid var(--line);`) so it evokes Halo's crisp `rounded-2xl` hero container floating on `var(--paper)` while leaving room for the fixed `.site-nav` above it.
  - On small screens (`< 900px`), let `min-height: 0` so nothing clips or overflows vertically.
- **Ambient Background Video Layer** (`.hero-media`, `position: absolute; inset: 0; z-index: 0; pointer-events: none;`):
  - `<video class="ambient-video" data-ambient-video autoplay muted loop playsinline preload="metadata" aria-hidden="true">`
  - Source URL: `https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260423_161253_c72b1869-400f-45ed-ac0c-52f68c2ed5bd.mp4`
  - CSS: `width: 100%; height: 100%; object-fit: cover; filter: var(--hero-video-filter); opacity: 0.72; transition: filter 380ms ease, opacity 380ms ease;`
  - Scrim layer (`.hero-scrim::after` or sibling div): `background: var(--hero-video-scrim);`
  - Keep OurBank's subtle scroll-driven exit drift (`animation-timeline: view()` inside `@supports`).
- **Keep BOTH hero columns**:
  - Left: `.eyebrow-badge` (`Savings at 7.00% p.a.`), masked `.lines` headline `Banking built around you.` (with drawn `.hero-underline` and `.text-gradient-green`), concise lead, `.hero-actions` with **`Open an account` upgraded to `.btn.btn-lg.btn-pill-arrow`** + secondary `Login` pill.
  - **Below `.hero-actions` inside left column:** compact **Hero Brand Marquee** (`max-width: 28rem; margin-top: clamp(2rem, 4vw, 3.25rem);`, `--marquee-dur: 22s`, `data-loop`). Style the 7 typographic wordmarks using CSS classes (matching Halo's contrasting type rhythm: serif bold, black uppercase sans, italic semi-bold, monospace tracked uppercase, Palatino regular, condensed impact-style, Verdana bold) in `color-mix(in srgb, var(--fg) 58%, transparent)`.
  - Right: keep OurBank's signature **`.hero-viz`** SVG deposit-to-growth chart with pointer parallax (`--mx`/`--my`), animated curve draw, `countTo` (`₹50,000 → ₹53,500`), `+₹3,500` badge, and offscreen-paused SMIL particles!
- *(Note: The marquee labels and "Backed by" labels below are illustrative fintech placeholder marks matching Halo's typographic rhythm. Use clearly generic/ecosystem labels or flag them for copy review before any public launch so unverified partnerships aren't implied.)*

#### 2. Info Bento Section — "Meet OurBank." (`#meet`, placed cleanly between Hero & Money Movement OR upgrading `#why`)
- Keep the seamless `var(--paper)` canvas with generous vertical rhythm (`padding-block: var(--section)`).
- **Row 1 (2-col intro):**
  - Left: `h2` `"Meet OurBank."` (`letter-spacing: -0.03em; font-weight: 600;`) with `.text-gradient-green` on `"OurBank."` + `.btn.btn-pill-arrow` `"Discover it"` linking to `#services`.
  - Right: calm, high-legibility statement (`font-size: clamp(1.35rem, 1.05rem + 1.1vw, 1.9rem); line-height: 1.4; color: var(--fg-muted);`): `"A modern digital account built to help your savings grow steadily while staying liquid, secure, and always within reach."`
- **Row 2 (4-col asymmetric bento grid, `gap: 1rem`):**
  - **Card 1 (`grid-column: span 2` on `>= 1024px`):** `.bento-card.bento-card--media`
    - Rounded `var(--r-card)` (`16px`), `min-height: 20rem`, `overflow: hidden`, `position: relative`, `border: 1px solid var(--line)`.
    - Background image via an inner `.bento-bg` (`position: absolute; inset: 0; background-size: cover; background-position: center; transition: transform 900ms var(--ease-out);`) using:
      `https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20260423_164207_f243351d-ed59-48ec-83a0-a5e996bdbe3c.png&w=1280&q=85`
    - Overlay scrim: `background: var(--bento-img-scrim);`
    - Hover micro-interaction: `.bento-card--media:hover .bento-bg { transform: scale(1.04); }` (text stays crisp & unscaled).
    - Top heading: `"Savings that bloom"` (`var(--fg-strong)`). Bottom body: `"Earn steady 7.00% p.a. returns with automated tracking and zero-charge transactions."` (`var(--fg-muted)`).
  - **Card 2 (1 col):** `.bento-card.bento-card--dark`
    - Solid OurBank dark-indigo panel (`background: var(--dk-glow), var(--dk-bg-2); border: 1px solid var(--dk-line); border-radius: var(--r-card); min-height: 20rem;`).
    - Hover interaction: subtle `transform: translateY(-4px); border-color: color-mix(in srgb, var(--violet-400) 48%, var(--dk-line-strong)); box-shadow: var(--shadow-md);` with `transition: transform var(--dur) var(--ease-out), border-color var(--dur), box-shadow var(--dur);`.
    - Heading: `"Always fluid,\nalways ready."` (`var(--dk-fg)`). Body: `"Instant deposits and withdrawals with full balance visibility — no hidden waits."` (`var(--dk-fg-muted)`).
  - **Card 3 (1 col):** Same `.bento-card.bento-card--dark` treatment with `data-delay="180"`.
    - Heading: `"Fully\nautomated."` (`var(--dk-fg)`). Body: `"Real-time ledger updates, reward points, and 24/7 monitoring running quietly behind the scenes."` (`var(--dk-fg-muted)`).
  - Stagger all three cards with existing `[data-reveal]` (`data-delay="0"`, `"90"`, `"180"`).

#### 3. Backed By / Ecosystem Marquee Row (`.backers`)
- Compact breathing band between `#meet` and `#flow` (or right after `#why`) with subtle top/bottom hairlines (`border-block: 1px solid var(--line)`).
- 4-column grid (`grid-template-columns: 1fr` mobile, `minmax(0, 1fr) minmax(0, 3fr)` on `>= 768px`, `gap: 2rem; align-items: center;`).
- Left caption: `"Powered by resilient rails\nand forward-thinking partners."` (`var(--fg-muted)`, `var(--fs-small)` / `0.95rem`).
- Right track: `.marquee.marquee--reverse` with `--marquee-dur: 30s`, `data-loop`, `margin-inline` gaps matching Halo's generous spacing (`2.5rem`), 8 contrasting typographic wordmarks duplicated once with `aria-hidden="true"` on the clone.
- Color: `color-mix(in srgb, var(--fg) 50%, transparent)`, gently brightening on hover (`color: var(--fg)` with `transition: color 200ms ease`).

#### 4. Existing Money Movement Section (`.flow`) — Keep Intact
- Keep OurBank's signature animated transfer track (`.transfer-track`, travelling `.t-chip` pills, dashed animated connector, `data-loop`). Upgrade the `Continue securely` CTA to `.btn.btn-pill-arrow` for cohesive micro-interactions across the page.

#### 5. Use Modes Showcase Section (`#modes`) — Ambient Video Card
- 2-column asymmetric layout (`grid-template-columns: 1fr` mobile, `minmax(0, 0.92fr) minmax(0, 1.08fr)` on `>= 900px`, `gap: clamp(2rem, 5vw, 3.5rem); align-items: start;`).
- **Left column** (`position: sticky; top: 6.5rem;` on desktop):
  - `.eyebrow-badge` `"OurBank in Practice"`
  - `h2` `"Use modes"` (`font-size: clamp(2.5rem, 1.6rem + 3vw, 4.25rem); letter-spacing: -0.04em; line-height: 0.98; font-weight: 600;`)
  - Lead paragraph (`max-width: 36ch; color: var(--fg-muted);`).
  - **Progressive enhancement (matches dashboard segmented motion):** Add 3 minimal hairline mode selectors (`Commerce`, `Savings`, `Loans`) using `aria-selected` + keyboard arrow navigation. Clicking or selecting smoothly cross-fades the overlay copy (`opacity` + `translateY(10px)`, reusing `var(--ease-out)`) inside the ambient video card without resetting the video playback! Default to `Commerce` (or `Personal Savings`) on load.
- **Right column:** `.mode-card` (`position: relative; border-radius: var(--r-showcase); overflow: hidden; min-height: clamp(26rem, 62vw, 45rem); border: 1px solid var(--line); box-shadow: var(--shadow-md);`)
  - Ambient `<video class="ambient-video" data-ambient-video autoplay muted loop playsinline preload="metadata" aria-hidden="true">`
  - Source URL: `https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260423_183428_ab5e672a-f608-4dcb-b319-f3e040f02e2d.mp4`
  - Scrim overlay: `background: var(--showcase-scrim);`
  - Overlay content (`position: relative; z-index: 2; padding: clamp(2rem, 4vw, 3rem);`):
    - `h3` (`font-size: clamp(2rem, 1.4rem + 2vw, 3rem); letter-spacing: -0.03em; font-weight: 600;`)
    - Supporting paragraph (`max-width: 30rem; color: var(--fg-muted);`)
    - `.circle-link` `"Know more"` linking to `./registration.html` (or `#services`).

#### 6. Existing Services Dark Accordion (`.services.dark`) + Footer (`.site-footer`) — Keep Intact
- Keep all four interactive dark service strips with their mini SVG line-art animations and the footer's rising wordmark + CTA curve. Upgrade the footer CTA button to `.btn.btn-light.btn-lg.btn-pill-arrow` so the arrow-circle motif bookends the entire page cleanly.

---

### 5. JavaScript Enhancements (`assets/js/home.js` / `assets/js/ui.js`)

Keep all new JS tiny, dependency-free, and consistent with the existing `window.OB` pattern:

1. **Ambient Video Lifecycle (`initAmbientVideos()` in `assets/js/home.js`):**
   - Select all `video[data-ambient-video]`.
   - If `OB.reduced`: pause videos immediately, hide or set `opacity: 0` so the CSS gradient glow acts as a calm static backdrop.
   - Otherwise, attach an `IntersectionObserver` (`threshold: 0.05`) that calls `video.play().catch(() => {})` when intersecting and `video.pause()` when offscreen (matching the existing hero SMIL `pauseAnimations()` pattern).
   - Also pause/resume on `document.visibilitychange` to conserve battery.
   - Handle `error` events gracefully by adding `.is-unavailable` so CSS hides the broken video element and lets the radial gradient shine cleanly.
2. **Use Modes Panel Switcher (`initUseModes()` in `assets/js/home.js`):**
   - Wire `[data-mode-tab]` buttons to `[data-mode-panel]` panels inside `.mode-card` (updating `aria-selected`, `hidden`, `tabindex`, and active class with smooth CSS transition).
   - Support Left/Right/Up/Down arrow keys and Home/End for full ARIA tablist accessibility.
3. **Marquee Observer Reuse:**
   - Reuse the existing `OB.playWhileVisible('[data-loop]')` call in `assets/js/home.js` — simply add `data-loop` to every `.marquee` element. No duplicate observer code!
4. **Dynamic Reduced-Motion Listener:**
   - Listen to `window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', ...)` so ambient videos immediately pause/resume if the user toggles OS reduced-motion while the page is open.

---

### 6. Accessibility, Performance & Visual Checklist

Before finishing, verify every single item:
- [ ] Run `npm run build` and confirm zero Vite build errors or broken relative paths.
- [ ] Check `index.html` in **both Light and Dark themes** (clicking `.theme-toggle` and reloading with `localStorage` persisted):
  - Zero contrast failures on hero headline, subtitle, marquee text, bento image card text, dark bento cards, and use-mode video card overlay.
  - Video scrims adapt smoothly during `.theme-switching` without harsh flashes.
- [ ] Check responsive widths: **390px** (mobile), **768px** (tablet), **1024px** (laptop), **1440px** (desktop). Zero horizontal overflow (`overflow-x: clip`), no clipped hero CTAs or marquees, mobile drawer works smoothly.
- [ ] Verify both marquees loop **seamlessly** (no jump at `-50%`), pause on hover/focus/offscreen, and screen readers skip the cloned half (`aria-hidden="true"`).
- [ ] Confirm `prefers-reduced-motion: reduce` stops marquees, pauses/hides videos, removes card lifts/parallax, and leaves all content legible.
- [ ] Confirm existing routes (`registration.html`, `login.html`, `dashboard.html`) and `sessionStorage` banking flows are untouched and fully functional.
- [ ] Add concise CSS comments explaining the scrim/theme tokens and remove any unused dead code. Do **not** touch `footer/`, `images/`, or legacy `index.css`.
- [ ] Verify with screenshots/browser inspection if available, and summarize exact files changed and any placeholder brand names that should be customized before production deployment.
```

---

## Reference Map (Original Repo Files)
- Design tokens & dark theme: [assets/css/tokens.css](assets/css/tokens.css)
- Base primitives, buttons, nav, reveals: [assets/css/base.css](assets/css/base.css)
- Homepage layout & existing animations: [assets/css/home.css](assets/css/home.css)
- Homepage markup: [index.html](index.html)
- Shared UI helpers (`OB.playWhileVisible`, `OB.pointerParallax`, theme engine): [assets/js/ui.js](assets/js/ui.js)
- Homepage choreography: [assets/js/home.js](assets/js/home.js)
