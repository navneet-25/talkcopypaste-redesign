/* ══════════════════════════════════════════════════════
   TalkCopyPaste — interactions & live left-to-right strip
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
    nav.classList.toggle('is-stuck', window.scrollY > 20);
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

  /* ── hero waveform bars (desktop + mobile) ── */
  const heights = [9, 15, 22, 12, 18, 8, 20, 14, 10, 17, 11, 21, 7];
  ['#pillBars', '#mobBars', '#stageBars'].forEach((sel) => {
    const el = $(sel);
    if (!el) return;
    el.innerHTML = heights.map((h, i) =>
      `<i style="--h:${h}px;--d:${(i * 0.075).toFixed(2)}s"></i>`
    ).join('');
  });

  /* ── hero curved ribbon: continuous left -> notch -> black strip flow ── */
  const rawTP = $('#rawTextPath');
  const cleanTP = $('#cleanTextPath');
  if (rawTP && cleanTP) {
    const measureChunk = (tp, fallback) => {
      const ch = tp.querySelector('.chunk');
      if (!ch || typeof ch.getComputedTextLength !== 'function') return fallback;
      const len = ch.getComputedTextLength();
      return len > 100 ? len : fallback;
    };

    if (!reduce) {
      let rawUnit = measureChunk(rawTP, 960);
      let cleanUnit = measureChunk(cleanTP, 760);
      let offsetRaw = -rawUnit * 0.35;
      let offsetClean = -cleanUnit * 0.15;
      let last = performance.now();
      const speed = 36; // px per second moving left -> right

      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => {
          rawUnit = measureChunk(rawTP, rawUnit);
          cleanUnit = measureChunk(cleanTP, cleanUnit);
        });
      }

      const loop = (now) => {
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        offsetRaw += speed * dt;
        offsetClean += speed * dt;
        if (offsetRaw >= 0) offsetRaw -= rawUnit;
        if (offsetClean >= 0) offsetClean -= cleanUnit;
        rawTP.setAttribute('startOffset', offsetRaw.toFixed(1));
        cleanTP.setAttribute('startOffset', offsetClean.toFixed(1));
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }
  }

  /* ── count-up numbers ─────────────────── */
  const counters = $$('.count');
  const runCount = (el) => {
    const to = Number(el.dataset.to || 0);
    const suffix = el.dataset.suffix || '';
    const prefix = el.dataset.prefix || '';
    if (reduce) { el.textContent = prefix + to + suffix; return; }
    const dur = 1000;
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
    }, { threshold: 0.35 });
    counters.forEach((c) => cio.observe(c));
  }

  /* ── SCRUB: scroll-driven cleanup ─────── */
  const scrub = $('#scrub');
  if (scrub) {
    const fillers = $$('.w--filler', scrub);
    const cleanWords = $$('.cw', scrub);
    const stagePill = $('#stagePill');
    const scrubBar = $('#scrubBar');
    const copied = $('#copiedBadge');
    const hint = $('#scrubHint');

    const apply = (p) => {
      fillers.forEach((w, i) => {
        const start = 0.08 + (i / Math.max(fillers.length, 1)) * 0.36;
        w.classList.toggle('struck', p >= start);
      });

      cleanWords.forEach((w, i) => {
        const start = 0.36 + (i / Math.max(cleanWords.length, 1)) * 0.45;
        w.classList.toggle('in', p >= start);
      });

      const done = p >= 0.85;
      if (stagePill) stagePill.classList.toggle('is-done', done);
      if (copied) copied.classList.toggle('in', done);
      if (hint) hint.textContent = done ? 'Copied' : p > 0.12 ? 'Cleaning' : 'Scroll';
      if (scrubBar) scrubBar.style.width = Math.round(clamp(p, 0, 1) * 100) + '%';
    };

    if (reduce) {
      apply(1);
    } else {
      let ticking = false;
      const update = () => {
        const rect = scrub.getBoundingClientRect();
        const vh = window.innerHeight;
        const total = rect.height + vh * 0.45;
        const passed = (vh * 0.78) - rect.top;
        const p = clamp(passed / total, 0.16, 1);
        apply(p);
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
        const offset = (center - vh / 2) / vh;
        const dir = row.classList.contains('marquee__row--rev') ? 1 : -1;
        const x = offset * speed * 2.2 * dir;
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
        if (!copyBtn.dataset.rest) copyBtn.dataset.rest = label.textContent;
        const prev = copyBtn.dataset.rest;
        label.textContent = 'Copied';
        setTimeout(() => { label.textContent = prev; }, 1800);
      } catch {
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

  /* ── smooth anchor offset ─────────────── */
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
