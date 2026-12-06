/* ══════════════════════════════════════════════════════
   TalkCopyPaste — interactions
   No dependencies, progressive enhancement.
   ══════════════════════════════════════════════════════ */
(() => {
  'use strict';

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $  = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ── year ─────────────────────────────── */
  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ── nav state ────────────────────────── */
  const nav = $('#nav');
  const onScrollNav = () => {
    if (!nav) return;
    nav.classList.toggle('is-stuck', window.scrollY > 24);
  };
  onScrollNav();
  window.addEventListener('scroll', onScrollNav, { passive: true });

  /* ── mobile menu ──────────────────────── */
  const burger = $('#burger');
  const sheet  = $('#sheet');
  if (burger && sheet) {
    burger.addEventListener('click', () => {
      const open = burger.getAttribute('aria-expanded') === 'true';
      burger.setAttribute('aria-expanded', String(!open));
      sheet.classList.toggle('is-open', !open);
      nav.classList.toggle('is-open', !open);
      document.body.classList.toggle('is-locked', !open);
    });
    sheet.addEventListener('click', (e) => {
      if (e.target.closest('a')) {
        burger.setAttribute('aria-expanded', 'false');
        sheet.classList.remove('is-open');
        nav.classList.remove('is-open');
        document.body.classList.remove('is-locked');
      }
    });
  }

  /* ── scroll progress ──────────────────── */
  const bar = $('.scroll-progress i');
  const onProgress = () => {
    if (!bar) return;
    const h = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.width = (h > 0 ? (window.scrollY / h) * 100 : 0) + '%';
  };
  onProgress();
  window.addEventListener('scroll', onProgress, { passive: true });

  /* ── reveal on scroll ─────────────────── */
  const revealEls = $$('[data-reveal]');
  revealEls.forEach((el) => {
    const d = el.dataset.delay;
    if (d) el.style.setProperty('--rd', `${Number(d) / 1000}s`);
  });

  if (reduce) {
    revealEls.forEach((el) => el.classList.add('in'));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        en.target.classList.add('in');
        io.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
    revealEls.forEach((el) => io.observe(el));
  }

  /* ── word-by-word heading reveal for big copy ── */
  // (kept CSS-only, the .line__in animation covers the hero)

  /* ── hero waveform bars ───────────────── */
  const wave = $('#pillBars');
  if (wave) {
    const heights = [9, 15, 22, 12, 18, 8, 20, 14, 10, 17, 11, 21, 7];
    wave.innerHTML = heights.map((h, i) =>
      `<i style="--h:${h}px;--d:${(i * 0.075).toFixed(2)}s"></i>`
    ).join('');
  }
  const stageBars = $('#stageBars');
  if (stageBars) {
    const heights = [8, 14, 19, 10, 15, 7, 17, 12, 9, 16, 10, 18, 6];
    stageBars.innerHTML = heights.map((h, i) =>
      `<i style="--h:${h}px;--d:${(i * 0.08).toFixed(2)}s"></i>`
    ).join('');
  }

  /* ── hero signal strip: raw voice resolves into clean text ── */
  const signal = $('#signal');
  if (signal) {
    $$('.signal__cleantext span', signal).forEach((w, i) => {
      w.style.setProperty('--i', i);
    });
    if (reduce) {
      signal.classList.add('is-live');
    } else {
      const sio = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          signal.classList.add('is-live');
          sio.disconnect();
        });
      }, { threshold: 0.35 });
      sio.observe(signal);
    }
  }

  /* ── count-up numbers ─────────────────── */
  const counters = $$('.count');
  const runCount = (el) => {
    const to = Number(el.dataset.to || 0);
    const suffix = el.dataset.suffix || '';
    const prefix = el.dataset.prefix || '';
    if (reduce) { el.textContent = prefix + to + suffix; return; }
    const dur = 1300;
    const t0 = performance.now();
    const tick = (now) => {
      const p = clamp((now - t0) / dur, 0, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = prefix + Math.round(to * eased) + suffix;
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  if (counters.length) {
    const cio = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        runCount(en.target);
        cio.unobserve(en.target);
      });
    }, { threshold: 0.6 });
    counters.forEach((c) => cio.observe(c));
  }

  /* ── SCRUB: the main scroll story ────────
     pin-less: as the section scrolls through the viewport,
     fillers get struck out, then clean words type in.
  ───────────────────────────────────────── */
  const scrub = $('#scrub');
  if (scrub) {
    const fillers = $$('.w--filler', scrub);
    const cleanWords = $$('.cw', scrub);
    const stagePill = $('#stagePill');
    const scrubBar = $('#scrubBar');
    const copied = $('#copiedBadge');
    const hint = $('#scrubHint');

    const apply = (p) => {
      const raw = scrub.querySelector('.rawtext');
      if (raw) raw.style.color = p > 0.15 ? 'var(--ink-soft)' : '';

      scrub.classList.toggle('is-running', p > 0.05);

      // phase 1 (0.05 → 0.45): strike fillers one by one
      const strikeEnd = 0.45;
      fillers.forEach((w, i) => {
        const start = 0.05 + (i / Math.max(fillers.length, 1)) * (strikeEnd - 0.08);
        w.classList.toggle('struck', p >= start);
        w.style.opacity = p >= start ? '' : '';
      });

      // phase 2 (0.45 → 0.9): clean words fade in
      cleanWords.forEach((w, i) => {
        const start = 0.44 + (i / Math.max(cleanWords.length, 1)) * 0.42;
        w.classList.toggle('in', p >= start);
      });

      // phase 3 (0.9 →): copied pill
      const done = p >= 0.9;
      if (stagePill) stagePill.classList.toggle('is-done', done);
      if (copied) copied.classList.toggle('in', done);
      if (hint) hint.textContent = done ? 'pasted' : p > 0.08 ? 'cleaning' : 'scroll';
      if (scrubBar) scrubBar.style.width = Math.round(clamp(p, 0, 1) * 100) + '%';
    };

    if (reduce) {
      apply(1);
    } else {
      let ticking = false;
      const update = () => {
        const rect = scrub.getBoundingClientRect();
        const vh = window.innerHeight;
        // progress: 0 when section top enters 80% vh, 1 when bottom leaves 20% vh
        const total = rect.height + vh * 0.6;
        const passed = (vh * 0.8) - rect.top;
        const p = clamp(passed / total, 0, 1);
        apply(Math.pow(p, 0.85));
        ticking = false;
      };
      const onScroll = () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(update);
      };
      update();
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll, { passive: true });
    }
  }

  /* ── speed bars fill on view ──────────── */
  const fills = $$('.bar__fill');
  if (fills.length) {
    const fio = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        en.target.style.width = en.target.dataset.fill + '%';
        fio.unobserve(en.target);
      });
    }, { threshold: 0.5 });
    fills.forEach((f) => fio.observe(f));
  }

  /* ── marquee scroll-driven drift ──────── */
  const marquees = $$('.marquee__row');
  if (marquees.length && !reduce) {
    let mTick = false;
    const move = () => {
      const vh = window.innerHeight;
      marquees.forEach((row) => {
        const r = row.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        const speed = Number(row.dataset.speed || 40);
        const center = r.top + r.height / 2;
        const offset = (center - vh / 2) / vh; // -1 .. 1
        const dir = row.classList.contains('marquee__row--rev') ? 1 : -1;
        const x = offset * speed * 2.4 * dir;
        row.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
      });
      mTick = false;
    };
    const onMarquee = () => {
      if (mTick) return;
      mTick = true;
      requestAnimationFrame(move);
    };
    window.addEventListener('scroll', onMarquee, { passive: true });
    window.addEventListener('resize', onMarquee, { passive: true });
    move();
  }

  /* ── card tilt (pointer devices only) ─── */
  const fine = window.matchMedia('(hover:hover) and (pointer:fine)').matches;
  if (fine && !reduce) {
    $$('[data-tilt]').forEach((card) => {
      let raf = null;
      const onMove = (e) => {
        if (raf) return;
        raf = requestAnimationFrame(() => {
          const r = card.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width - 0.5;
          const py = (e.clientY - r.top) / r.height - 0.5;
          card.style.transform =
            `perspective(900px) rotateX(${(-py * 3.4).toFixed(2)}deg) rotateY(${(px * 3.4).toFixed(2)}deg) translateY(-3px)`;
          raf = null;
        });
      };
      const reset = () => { card.style.transform = ''; };
      card.addEventListener('pointermove', onMove);
      card.addEventListener('pointerleave', reset);
      card.addEventListener('blur', reset);
    });
  }

  /* ── copy install prompt ──────────────── */
  const copyBtn = $('#copyBtn');
  const installText = $('#installText');
  const toast = $('#toast');
  const showToast = (msg) => {
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('in');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toast.classList.remove('in'), 2200);
  };

  if (copyBtn && installText) {
    copyBtn.addEventListener('click', async () => {
      const text = installText.textContent.trim();
      try {
        await navigator.clipboard.writeText(text);
        showToast('Install prompt copied');
        const label = copyBtn.querySelector('span');
        const prev = label.textContent;
        label.textContent = 'copied';
        setTimeout(() => { label.textContent = prev; }, 1800);
      } catch {
        // fallback for non-secure contexts
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;left:-9999px;top:0';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); showToast('Install prompt copied'); }
        catch { showToast('Copy failed — select the text manually'); }
        ta.remove();
      }
    });
  }

  /* ── smooth anchor offset for fixed nav ─ */
  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      if (!id || id === '#' || id.length < 2) return;
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      const y = target.getBoundingClientRect().top + window.scrollY - 70;
      window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
      history.replaceState(null, '', id);
    });
  });
})();
