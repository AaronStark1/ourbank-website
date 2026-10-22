# OurBank showcase reel

A ~20 second silent product reel of the real OurBank app, recorded with Playwright and cut with ffmpeg. It's built to play on hover in a portfolio card.

| File | What it is |
| --- | --- |
| `banking-app-showcase.mp4` | 1920×1080, 30 fps, H.264 (High@4.1, yuv420p, BT.709), faststart, no audio, about 1.4 MB |
| `banking-app-poster.webp` | 1920×1080 poster: the dark dashboard right after the deposit. It's also the reel's first and last frame, so hover-in and looping never jump. |
| `record-showcase.mjs` | The whole pipeline: static server → scripted take → cut → encode → poster |

## What the reel shows

1. **Landing hero.** The page builds itself: masked headline, growth curve, ₹50,000 → ₹53,500 counter. The pointer drifts over the chart (parallax) and presses the hero's **Login** button.
2. **Sign in.** The account number and password are typed into the real form. The secure-connection line draws and locks.
3. **Dashboard.** The balance counts up and the step chart draws. Then a ₹25,000 deposit with the live preview strip: the pill flies into the balance and the pointer follows it, the balance counts up to ₹1,84,250.00, and a new chart step draws in.
4. **Theme.** One click on the theme toggle re-tones the whole product to the dark theme. The pointer then leaves, so the closing frame matches the poster.

Every frame is the running app. Nothing is mocked or composited, apart from a small pointer overlay. Headless Chromium paints no cursor, so the script injects a small arrow and click ripple that follow the real mouse events Playwright sends.

The edits are:

- a 0.3 s still of the poster frame at the start
- dissolves between pages (0.4 s, and 0.3 s into the dashboard)
- two short freezes for beats the app's own redirects cut short: the pressed Login button (0.4 s, under the dissolve) and the locked "Secure" state (0.8 s)

## Regenerate

Requires Node 20+ and network access. npm needs it, and the site itself loads Google Fonts and Font Awesome.

```bash
cd showcase
npm install                      # playwright 1.64.1 + ffmpeg-static (has libx264/libwebp)
npx playwright install chromium  # only if Playwright's Chromium isn't cached yet
npm run record                   # about 35 s; rewrites the .mp4 and .webp in place
```

`node record-showcase.mjs --keep` leaves the raw screencast frames, scene marks and frame timestamps (`take.json`), and the per-clip frame sequences in `.work/` (git-ignored, about 150 MB) for inspection. Without `--keep`, `.work/` is deleted after a successful run.

### How it works

- **Server:** a tiny built-in static server on `127.0.0.1` with a random port serves the repo root. No Vite dev client is injected, and no URL bar appears in the frames.
- **Browser:** Playwright's bundled Chromium in a 1680×945 CSS-pixel window at `--force-device-scale-factor=1.142857` (8/7), which renders exactly 1920×1080 device pixels.
  - 945 px is the shortest 16:9 height where the balance, the chart and the Deposit button share one frame, so the deposit pill's whole flight stays on screen.
  - The scale is set on the browser rather than through Playwright's viewport emulation. Under emulation, CDP screencast frames are capped at the CSS size and would need upscaling.
  - Context options: light colour scheme, `reducedMotion: 'no-preference'`, `en-IN`, `Asia/Kolkata`.
- **Capture:** CDP `Page.startScreencast` delivers about 53 fps of native 1080p JPEG frames with swap timestamps. An init script records the page-clock moment each scene's own entrance starts (`#hero-title.in`, `#login-panel.in`, `.statement.ready`), so cuts line up with the app's animations. Each cut is then resampled to a constant 30 fps.
- **Human input:** pointer moves follow a gently bowed Bézier path with minimum-jerk easing, and their duration scales with distance. Typing has a seeded, varied rhythm, so every run moves the same way.
- **Edit and encode:** `xfade` dissolves, then libx264 `-preset veryslow -tune animation -crf 20 -profile:v high -level 4.1 -g 300 -movflags +faststart` with explicit BT.709 tags. The poster is a lossless screenshot of the closing state, saved as WebP at quality 90.

To retime a scene, change the `sleep`/`sleepUntil`/`glideTo` durations in `record()`. To change the cut points, edit the `{ from, to, lead, hold, xfade }` entries in the `clips` array in `main()`; they are offsets from the scene marks recorded during the take.

## Demo data

The customer is fictional: **Ananya Rao**, account `402100561024`, password `demo-2026`.

- **Seeded history:** six weeks of synthetic transactions (`HISTORY` in the script) are written to the tab's `sessionStorage`, so the chart has a story. They use exactly the JSON shape the registration form and dashboard write themselves.
- **Real UI:** sign-in and the deposit go through the real interface and the app's own validation.
- **No backend:** the customer record never leaves the browser tab. The only outside requests are the site's web fonts and icon stylesheet (Google Fonts, Font Awesome on cdnjs).
- **What's on screen:** the dashboard shows the account number only masked (`A/C ••••1024`), and passwords are only typed into password fields. The "Last entry" timestamp shows the moment of recording.

## Embedding as a hover preview

```html
<video src="banking-app-showcase.mp4" poster="banking-app-poster.webp"
       muted loop playsinline preload="metadata"
       width="1920" height="1080" style="width:100%;height:auto"></video>
<script>
  document.querySelectorAll('video[loop]').forEach((v) => {
    const card = v.closest('a, article') || v;
    card.addEventListener('mouseenter', () => { v.play().catch(() => {}); });
    card.addEventListener('mouseleave', () => { v.pause(); v.currentTime = 0; });
  });
</script>
```
