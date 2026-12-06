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
        const prev = label.textContent;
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


  /* ══ inner pages: reveal on scroll ══ */
  const reveals = $$('.reveal');
  if (reveals.length) {
    if (reduce) {
      reveals.forEach((el) => el.classList.add('is-in'));
    } else {
      const rio = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          en.target.classList.add('is-in');
          rio.unobserve(en.target);
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -36px 0px' });
      reveals.forEach((el) => rio.observe(el));
    }
  }

  /* ══ copy buttons ══ */
  $$('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const text = btn.getAttribute('data-copy') || '';
      const label = btn.textContent.trim();
      const done = () => {
        btn.textContent = 'Copied';
        setTimeout(() => { btn.textContent = label; }, 1600);
        if (toast) { toast.textContent = 'Copied to clipboard'; toast.classList.add('in'); setTimeout(() => toast.classList.remove('in'), 1800); }
      };
      try {
        await navigator.clipboard.writeText(text);
        done();
      } catch {
        const ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); done(); } catch { /* noop */ }
        ta.remove();
      }
    });
  });

  /* ══ table of contents active state ══ */
  const tocLinks = $$('.doc__side a');
  if (tocLinks.length) {
    const map = new Map();
    tocLinks.forEach((a) => {
      const id = a.getAttribute('href').slice(1);
      const target = document.getElementById(id);
      if (target) map.set(target, a);
    });
    const sync = () => {
      let current = null;
      map.forEach((a, el) => {
        if (el.getBoundingClientRect().top <= 140) current = a;
      });
      tocLinks.forEach((a) => a.classList.toggle('is-active', a === current));
    };
    sync();
    window.addEventListener('scroll', sync, { passive: true });
  }

  /* ══ time-saved calculator ══ */
  const slider = document.getElementById('words-slider');
  if (slider) {
    const valueEl = document.getElementById('slider-value');
    const hoursEl = document.getElementById('hours-saved');
    const minEl = document.getElementById('minutes-saved');
    const daysEl = document.getElementById('work-days-saved');
    const booksEl = document.getElementById('books-count');
    const lineEl = document.getElementById('meaning-line');
    const calc = (w) => {
      const minutesSaved = (w / 40) - (w / 150);
      const yearlyHours = (minutesSaved * 250) / 60;
      const workDays = yearlyHours / 8;
      const books = Math.floor(yearlyHours / 5);
      return { min: Math.round(minutesSaved), hours: Math.round(yearlyHours),
               days: Math.round(workDays * 10) / 10, books };
    };
    const draw = (w) => {
      const r = calc(w);
      if (valueEl) valueEl.textContent = w.toLocaleString() + ' words';
      if (hoursEl) hoursEl.innerHTML = r.hours + ' hours<small>this year</small>';
      if (minEl) minEl.textContent = r.min + ' min';
      if (daysEl) daysEl.textContent = Math.round(r.days) + ' days';
      if (booksEl) booksEl.textContent = r.books + ' books';
      if (lineEl) lineEl.textContent = "That's enough time to read " + r.books + ' books, save ' + Math.round(r.days) +
        " work days, or finally learn that thing you've been putting off.";
      $$('.calc__preset').forEach((b) => b.classList.toggle('is-on', Number(b.dataset.value) === w));
    };
    slider.addEventListener('input', (e) => draw(parseInt(e.target.value, 10)));
    $$('.calc__preset').forEach((b) => {
      b.addEventListener('click', () => {
        const v = parseInt(b.dataset.value, 10);
        slider.value = String(v);
        draw(v);
      });
    });
    draw(parseInt(slider.value, 10));

    const ua = navigator.userAgent;
    let lbl = 'Download Free';
    if (ua.includes('Win')) lbl = 'Download for Windows';
    else if (ua.includes('Mac')) lbl = 'Download for macOS';
    const ctaBtn = document.getElementById('results-cta-btn');
    if (ctaBtn) ctaBtn.textContent = lbl;
  }

  /* ══ contact form (mailto handoff, no backend) ══ */
  const cform = document.getElementById('contact-form');
  if (cform) {
    cform.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!cform.reportValidity()) return;
      const fd = new FormData(cform);
      const name = fd.get('name') || '';
      const email = fd.get('email') || '';
      const phone = fd.get('phone') || '';
      const subject = fd.get('subject') || 'Website enquiry';
      const message = fd.get('message') || '';
      const body = 'Name: ' + name + '\nEmail: ' + email + '\nPhone: ' + phone +
                   '\n\n' + message + '\n\n— Sent from the TalkCopyPaste website';
      const link = 'mailto:hello@talkcopypaste.com?subject=' + encodeURIComponent('[TalkCopyPaste] ' + subject) +
                   '&body=' + encodeURIComponent(body);
      window.location.href = link;
      const status = document.getElementById('form-status');
      if (status) { status.hidden = false; }
      const sent = document.getElementById('sent');
      if (sent) { sent.hidden = false; sent.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    });
  }


})();
