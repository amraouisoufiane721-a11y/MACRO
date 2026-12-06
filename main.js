/* ==========================================================================
   Noctiluca Lab — page behaviour
   - loading state for the 3D scene, with a graceful static fallback
   - header, mobile navigation
   - GSAP intro, manifesto word-scrub, process step highlighting
   - pointer tilt on cards (fine pointers only)
   - form validation (demo only, nothing is sent)
   ========================================================================== */

(function () {
  'use strict';

  const root = document.documentElement;
  root.classList.add('js');

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const smallScreen = window.matchMedia('(max-width: 720px)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const hasGsap = typeof window.gsap !== 'undefined';
  const hasScrollTrigger = hasGsap && typeof window.ScrollTrigger !== 'undefined';

  if (hasScrollTrigger) window.gsap.registerPlugin(window.ScrollTrigger);

  /* ----------------------------------------------------------------------
     Footer year
     ---------------------------------------------------------------------- */
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ----------------------------------------------------------------------
     Header state + mobile nav
     ---------------------------------------------------------------------- */
  const header = document.querySelector('.site-header');
  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 24);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  const navToggle = document.querySelector('.nav-toggle');
  const nav = document.getElementById('site-nav');

  const setNav = (open) => {
    navToggle.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
  };

  navToggle.addEventListener('click', () => {
    setNav(navToggle.getAttribute('aria-expanded') !== 'true');
  });
  nav.addEventListener('click', (e) => {
    if (e.target.closest('a')) setNav(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      setNav(false);
      navToggle.focus();
    }
  });

  /* ----------------------------------------------------------------------
     Loader + 3D scene
     The scene is imported on demand so a blocked CDN can never break the page.
     ---------------------------------------------------------------------- */
  const loader = document.getElementById('loader');
  const loaderBar = document.getElementById('loader-bar');
  const loaderHint = document.getElementById('loader-hint');
  let sceneHandle = null;
  let fakeProgress = 8;

  const setProgress = (value, hint) => {
    if (loaderBar) loaderBar.style.width = value + '%';
    if (hint && loaderHint) loaderHint.textContent = hint;
  };

  const tick = window.setInterval(() => {
    fakeProgress = Math.min(fakeProgress + Math.random() * 9, 88);
    setProgress(fakeProgress);
  }, 220);

  const hideLoader = () => {
    window.clearInterval(tick);
    setProgress(100, 'Light ready');
    window.setTimeout(() => {
      if (loader) loader.classList.add('is-done');
      introHero();
    }, 250);
    window.setTimeout(() => loader && loader.remove(), 1400);
  };

  const supportsWebGL = () => {
    try {
      const probe = document.createElement('canvas');
      return !!(window.WebGLRenderingContext &&
        (probe.getContext('webgl2') || probe.getContext('webgl')));
    } catch (_) {
      return false;
    }
  };

  const enterFallback = (reason) => {
    window.clearInterval(tick);
    root.classList.add('no-webgl');
    if (loader) loader.remove();
    introHero();
    if (window.console && console.info) console.info('[scene] static fallback:', reason);
  };

  const canvas = document.getElementById('scene');

  if (!canvas || !supportsWebGL()) {
    enterFallback('no WebGL or no canvas');
  } else {
    // Failsafe: never leave the loader on screen for more than 12 seconds.
    const failsafe = window.setTimeout(() => enterFallback('timeout'), 12000);

    import('./scene.js')
      .then(({ startScene }) => {
        sceneHandle = startScene(canvas, {
          reduced: reduceMotion,
          small: smallScreen,
          onReady: () => {
            window.clearTimeout(failsafe);
            hideLoader();
          },
        });
      })
      .catch((err) => {
        window.clearTimeout(failsafe);
        enterFallback(err && err.message ? err.message : 'import failed');
      });
  }

  // Keep the scene light when the tab is hidden for a long time: nothing else to do,
  // scene.js already pauses its loop via the Page Visibility API.

  /* ----------------------------------------------------------------------
     Hero intro (GSAP). Splits the title into words and reveals them.
     ---------------------------------------------------------------------- */
  let heroPlayed = false;
  function introHero() {
    if (heroPlayed) return;
    heroPlayed = true;

    const title = document.querySelector('[data-split]');
    if (title && !title.dataset.split) {
      const words = title.textContent.trim().split(/\s+/);
      title.dataset.split = 'done';
      title.setAttribute('aria-label', title.textContent.trim());
      title.innerHTML = words
        .map((w) => `<span class="word" aria-hidden="true"><span>${w}</span></span>`)
        .join(' ');
    }

    if (!hasGsap || reduceMotion) return;

    const tl = window.gsap.timeline({ defaults: { ease: 'expo.out' } });
    tl.from('.hero__title .word > span', { yPercent: 110, duration: 1.3, stagger: 0.07 }, 0)
      .from('.hero__lead', { opacity: 0, y: 24, duration: 1.1 }, 0.45)
      .from('.hero__actions .btn', { opacity: 0, y: 16, duration: 0.9, stagger: 0.1 }, 0.6)
      .from('.brand, .nav-toggle, .site-nav', { opacity: 0, y: -10, duration: 0.8, stagger: 0.08 }, 0.2);
  }

  /* ----------------------------------------------------------------------
     Manifesto: each word lights up as the reader scrolls past it.
     ---------------------------------------------------------------------- */
  const manifesto = document.querySelector('[data-words]');
  if (manifesto) {
    const text = manifesto.textContent.trim();
    manifesto.setAttribute('aria-label', text);
    manifesto.innerHTML = text
      .split(/\s+/)
      .map((w) => `<span class="w" aria-hidden="true">${w}</span>`)
      .join(' ');

    const wordEls = Array.from(manifesto.querySelectorAll('.w'));

    if (hasScrollTrigger && !reduceMotion) {
      window.ScrollTrigger.create({
        trigger: manifesto,
        start: 'top 78%',
        end: 'bottom 45%',
        scrub: 0.4,
        onUpdate: (self) => {
          const lit = Math.round(self.progress * wordEls.length);
          wordEls.forEach((el, i) => el.classList.toggle('is-lit', i < lit));
        },
      });
    } else {
      wordEls.forEach((el) => el.classList.add('is-lit'));
    }
  }

  /* ----------------------------------------------------------------------
     Process: highlight the step closest to the middle of the viewport.
     ---------------------------------------------------------------------- */
  const steps = Array.from(document.querySelectorAll('.step'));
  const activateStep = (index) => {
    steps.forEach((s, i) => s.classList.toggle('is-active', i === index));
  };

  if (hasScrollTrigger && !reduceMotion) {
    steps.forEach((step, index) => {
      window.ScrollTrigger.create({
        trigger: step,
        start: 'top 55%',
        end: 'bottom 45%',
        onEnter: () => activateStep(index),
        onEnterBack: () => activateStep(index),
      });
    });
  } else {
    activateStep(0);
  }

  /* ----------------------------------------------------------------------
     Reveal on scroll for section headers and cards (IntersectionObserver).
     Content is visible by default if JavaScript or the observer is missing.
     ---------------------------------------------------------------------- */
  const revealTargets = document.querySelectorAll('.section-head, .work-card, .manifesto__facts li, .contact__form');
  if ('IntersectionObserver' in window && !reduceMotion) {
    revealTargets.forEach((el, i) => {
      el.classList.add('reveal');
      el.style.transitionDelay = (i % 3) * 90 + 'ms';
    });
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0.12 }
    );
    revealTargets.forEach((el) => io.observe(el));
  }

  /* ----------------------------------------------------------------------
     Pointer tilt on work cards. Fine pointers only, never with reduced motion.
     ---------------------------------------------------------------------- */
  if (finePointer && !reduceMotion) {
    document.querySelectorAll('[data-tilt]').forEach((card) => {
      const MAX = 6;
      card.addEventListener('pointermove', (e) => {
        const rect = card.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        card.style.setProperty('--ry', ((px - 0.5) * MAX * 2).toFixed(2) + 'deg');
        card.style.setProperty('--rx', ((0.5 - py) * MAX * 2).toFixed(2) + 'deg');
        card.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
        card.style.setProperty('--my', (py * 100).toFixed(1) + '%');
      });
      card.addEventListener('pointerleave', () => {
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
      });
    });
  }

  /* ----------------------------------------------------------------------
     Contact form: client-side validation only. Nothing is sent.
     ---------------------------------------------------------------------- */
  const form = document.getElementById('contact-form');
  if (form) {
    const rules = {
      name: (v) => (v.trim().length >= 2 ? '' : 'Please enter at least 2 characters.'),
      email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'Enter a valid email address.'),
      message: (v) => (v.trim().length >= 10 ? '' : 'Tell us a little more (10 characters minimum).'),
    };

    const validateField = (name) => {
      const input = form.elements[name];
      const wrapper = input.closest('.field');
      const message = rules[name](input.value);
      wrapper.dataset.invalid = message ? 'true' : 'false';
      wrapper.querySelector('.field__error').textContent = message;
      input.setAttribute('aria-invalid', message ? 'true' : 'false');
      return !message;
    };

    Object.keys(rules).forEach((name) => {
      form.elements[name].addEventListener('blur', () => validateField(name));
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const status = document.getElementById('form-status');
      const valid = Object.keys(rules).map(validateField).every(Boolean);
      if (!valid) {
        status.textContent = 'Please fix the highlighted fields.';
        const firstInvalid = form.querySelector('[data-invalid="true"] input, [data-invalid="true"] textarea');
        if (firstInvalid) firstInvalid.focus();
        return;
      }
      status.textContent = 'Thank you. This is a demo form, so nothing was sent.';
      form.reset();
    });
  }

  // Expose a tiny debugging hook for QA (no effect on users).
  window.__noctiluca = {
    get sceneRunning() { return !!sceneHandle; },
    dispose() { if (sceneHandle) sceneHandle.dispose(); },
  };
})();
