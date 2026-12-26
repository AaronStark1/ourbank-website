/* ==========================================================================
   OurBank homepage: hero choreography, pointer parallax, ambient video
   lifecycle, use-mode tabs, looping money movement and marquees (only
   while visible), service strip interactions.
   ========================================================================== */
(function () {
  'use strict';
  const OB = window.OB;

  function initHero() {
    const hero = document.querySelector('.hero');
    if (!hero) return;
    const title = hero.querySelector('.lines');
    const big = document.getElementById('hero-big');
    const delta = document.getElementById('hero-delta');

    const start = () => {
      hero.classList.add('ready');
      title?.classList.add('in');
      if (!big) return;
      if (OB.reduced) {
        OB.renderNumber(big, 53500, { prefix: '₹' });
        delta?.classList.add('show');
        return;
      }
      OB.renderNumber(big, 50000, { prefix: '₹' });
      setTimeout(() => {
        OB.countTo(big, 53500, { from: 50000, prefix: '₹', duration: 1500 }).then(() => delta?.classList.add('show'));
      }, 1600);
    };

    // Wait for fonts so the masked line reveal does not jump on font swap.
    const ready = document.fonts?.ready || Promise.resolve();
    let started = false;
    const go = () => { if (!started) { started = true; start(); } };
    ready.then(go);
    setTimeout(go, 700); // safety net if fonts are slow

    OB.pointerParallax(hero.querySelector('.hero-viz') ? hero : null);

    // Pause the SMIL particle loop while the hero is offscreen.
    const svg = hero.querySelector('.viz-path svg');
    if (svg && 'IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => {
        try { e.isIntersecting ? svg.unpauseAnimations() : svg.pauseAnimations(); } catch (_) { /* older engines */ }
      }, { threshold: 0 }).observe(hero);
    }
  }

  function initServiceStrips() {
    const services = Array.from(document.querySelectorAll('.service'));
    if (!services.length) return;
    const setActive = (svc, active) => {
      svc.classList.toggle('is-active', active);
      svc.querySelector('.service-toggle')?.setAttribute('aria-expanded', String(active));
    };
    services.forEach((svc) => {
      const toggle = svc.querySelector('.service-toggle');
      toggle?.addEventListener('click', () => {
        const willOpen = !svc.classList.contains('is-active');
        services.forEach((s) => setActive(s, false));
        setActive(svc, willOpen);
      });
      // Keyboard users: focus expands via :focus-within; sync aria state.
      toggle?.addEventListener('focus', () => toggle.setAttribute('aria-expanded', 'true'));
      toggle?.addEventListener('blur', () => { if (!svc.classList.contains('is-active')) toggle.setAttribute('aria-expanded', 'false'); });
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') services.forEach((s) => setActive(s, false));
    });
  }

  /* Ambient videos play only while on screen, in a visible tab, with motion allowed.
     Anything else pauses them; a failed load hides the element so the CSS gradient shows. */
  function initAmbientVideos() {
    const videos = Array.from(document.querySelectorAll('video[data-ambient-video]'));
    if (!videos.length) return;
    const onScreen = new WeakSet();
    const sync = (video) => {
      const play = !OB.reduced && !document.hidden && onScreen.has(video) && !video.classList.contains('is-unavailable');
      if (!play) { video.pause(); return; }
      const started = video.play();
      if (started && started.catch) started.catch(() => { /* autoplay refused: stay on the first frame */ });
    };
    const syncAll = () => videos.forEach(sync);

    videos.forEach((video) => {
      video.muted = true; // the attribute alone is not always honoured by autoplay policies
      const ready = () => video.classList.add('is-ready');
      if (video.readyState >= 2) ready(); else video.addEventListener('loadeddata', ready, { once: true });
      // Offline or blocked: the load can fail before this script runs, so check the state as well
      // as listening for the event.
      const unavailable = () => { video.classList.add('is-unavailable'); video.pause(); };
      if (video.error || video.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) unavailable();
      else video.addEventListener('error', unavailable, { once: true });
    });

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) onScreen.add(entry.target); else onScreen.delete(entry.target);
          sync(entry.target);
        });
      }, { threshold: 0.05 });
      videos.forEach((video) => io.observe(video));
    } else {
      videos.forEach((video) => onScreen.add(video));
      syncAll();
    }
    document.addEventListener('visibilitychange', syncAll);
    // React if the OS reduced-motion setting is toggled while the page is open.
    window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', syncAll);
  }

  /* Use modes: an ARIA tablist whose panels cross-fade inside the video card.
     Only attributes and classes change, so the video underneath never restarts. */
  function initUseModes() {
    const tabs = Array.from(document.querySelectorAll('[data-mode-tab]'));
    const panels = Array.from(document.querySelectorAll('[data-mode-panel]'));
    if (!tabs.length || !panels.length) return;
    const select = (tab, focus) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        t.classList.toggle('is-active', on);
      });
      panels.forEach((p) => {
        const on = p.dataset.modePanel === tab.dataset.modeTab;
        p.hidden = !on;
        p.classList.toggle('is-active', on);
      });
      if (focus) tab.focus();
    };
    const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(tab));
      tab.addEventListener('keydown', (e) => {
        let next = -1;
        if (e.key in keys) next = (i + keys[e.key] + tabs.length) % tabs.length;
        else if (e.key === 'Home') next = 0;
        else if (e.key === 'End') next = tabs.length - 1;
        if (next < 0) return;
        e.preventDefault();
        select(tabs[next], true);
      });
    });
    select(tabs.find((t) => t.getAttribute('aria-selected') === 'true') || tabs[0]);
  }

  document.addEventListener('DOMContentLoaded', () => {
    initHero();
    initAmbientVideos();
    initUseModes();
    initServiceStrips();
    OB.playWhileVisible('[data-loop]');
    document.querySelectorAll('.footer-wordmark').forEach((el) => el.addEventListener('reveal', () => el.classList.add('in')));
  });
})();
