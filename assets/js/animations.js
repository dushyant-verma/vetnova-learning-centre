/* ==========================================================================
   VetNova – Scroll-Reveal, Hero Stat Count-Up & Dynamic Entrance Controller
   Pure vanilla JS; non-destructive, once-only IntersectionObserver, CLS-safe.
   ========================================================================== */
(function () {
  'use strict';

  const root = document.documentElement;
  root.classList.add('vn-anim-js');

  const prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let revealObserver = null;

  function markDone(el) {
    el.setAttribute('data-vn-done', 'true');
    el.classList.add('vn-revealed');
  }

  function revealElement(el) {
    if (!el || el.classList.contains('vn-revealed')) return;
    el.classList.add('vn-revealed');

    if (prefersReducedMotion) {
      markDone(el);
      return;
    }

    const delayMs = parseInt(el.style.getPropertyValue('--vn-delay') || '0', 10) || 0;
    const maxWait = delayMs + 900;

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      markDone(el);
      el.removeEventListener('transitionend', onEnd);
    };

    const onEnd = (e) => {
      if (e.target === el && (e.propertyName === 'opacity' || e.propertyName === 'transform')) {
        finish();
      }
    };

    el.addEventListener('transitionend', onEnd);
    window.setTimeout(finish, maxWait);
  }

  function ensureObserver() {
    if (revealObserver) return revealObserver;
    if (!('IntersectionObserver' in window) || prefersReducedMotion) return null;

    revealObserver = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            revealElement(entry.target);
            obs.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0.1,
        rootMargin: '0px 0px -36px 0px'
      }
    );

    return revealObserver;
  }

  function registerTarget(el, type, delayMs) {
    if (!el || el.dataset.vnBound === '1') return;
    el.dataset.vnBound = '1';
    el.setAttribute('data-vn-reveal', type || 'fade-up');
    if (typeof delayMs === 'number' && delayMs > 0) {
      el.style.setProperty('--vn-delay', `${delayMs}ms`);
    }

    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      revealElement(el);
      return;
    }

    // Immediate check if already inside initial viewport to avoid waiting unnecessarily
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.96 && rect.bottom > 0) {
      requestAnimationFrame(() => revealElement(el));
      return;
    }

    const obs = ensureObserver();
    if (obs) obs.observe(el);
  }

  function staggerList(nodes, type, stepMs, maxDelayMs) {
    const step = stepMs || (window.innerWidth <= 768 ? 75 : 90);
    const cap = maxDelayMs || 450;
    nodes.forEach((node, idx) => {
      registerTarget(node, type, Math.min(idx * step, cap));
    });
  }

  function tagHomepageSections() {
    // 1. Section headings & eyebrow labels (excluding hero, which has load animation)
    document
      .querySelectorAll(
        '.section-head .eyebrow, .section-head h2, .section-head p, ' +
        '.popular-course-header-copy .popular-course-eyebrow, .popular-course-header-copy .popular-course-title, .popular-course-header-copy .popular-course-desc, ' +
        '.faq-left-col .eyebrow, .faq-left-col h2, .faq-left-col .faq-description'
      )
      .forEach((el, idx) => {
        // Group stagger slightly within each section-head by child order
        const parent = el.parentElement;
        const pos = parent ? Array.from(parent.children).indexOf(el) : idx;
        registerTarget(el, 'fade-up', Math.min(Math.max(pos, 0) * 70, 210));
      });

    // 2. USP strip cards below hero
    staggerList(document.querySelectorAll('.usp-stats-container .usp-stat-item'), 'fade-up', 85);

    // 3. Pathway cards (BVSc, Clinicians, Specialists, Pet First Aid)
    staggerList(document.querySelectorAll('#who-should-apply .path-card'), 'fade-up', 95);

    // 4. Why Choose VetNova & Partnership cards (fade-in with subtle scale 0.95 -> 1)
    staggerList(document.querySelectorAll('#why-choose-vetnova .trust-signal-card'), 'fade-scale', 95);
    staggerList(document.querySelectorAll('#industry-partners .partner-compact-card'), 'fade-scale', 85);

    // 5. Course / program cards (staggered fade-up 80-100ms delay)
    staggerList(document.querySelectorAll('#popular-courses .popular-course-card'), 'fade-up', 90, 360);

    // 6. FAQ items & section CTAs
    staggerList(document.querySelectorAll('#faq .faq-item'), 'fade-up', 70, 350);
    document
      .querySelectorAll('.partner-compact-cta-wrap, #why-choose-vetnova .section-head, .finder-progress')
      .forEach((el) => registerTarget(el, 'fade-up', 60));

    // 7. Section images (gentle zoom-in scale 1.08 -> 1, excluding tiny avatars & hero image)
    document
      .querySelectorAll('#who-should-apply .path-card .photo img, #popular-courses .popular-course-image')
      .forEach((img) => registerTarget(img, 'img-zoom', 0));
  }

  /* ========================================================================
     Hero Stats Count-Up Animation (3,000+, 150+, 98%, 4.9 / 5)
     ======================================================================== */
  function parseHeroStat(rawText) {
    const text = (rawText || '').trim();

    // Rating pattern: "4.9 / 5"
    const ratingMatch = text.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+)$/);
    if (ratingMatch) {
      return {
        kind: 'decimal',
        target: parseFloat(ratingMatch[1]),
        decimals: (ratingMatch[1].split('.')[1] || '').length,
        suffix: ` / ${ratingMatch[2]}`
      };
    }

    // Integer with optional comma and suffix: "3,000+", "150+", "98%"
    const numMatch = text.match(/^([\d,]+)(.*)$/);
    if (numMatch) {
      return {
        kind: 'int',
        target: parseInt(numMatch[1].replace(/,/g, ''), 10),
        useComma: numMatch[1].includes(','),
        suffix: numMatch[2] || ''
      };
    }

    return null;
  }

  function animateHeroStatValue(el) {
    if (!el || el.dataset.vnCountDone === '1') return;
    el.dataset.vnCountDone = '1';

    const originalText = el.textContent.trim();
    const parsed = parseHeroStat(originalText);
    if (!parsed || isNaN(parsed.target)) return;

    if (prefersReducedMotion) {
      el.textContent = originalText;
      return;
    }

    // Lock minimum width briefly to prevent horizontal layout jitter while digits tick
    const rect = el.getBoundingClientRect();
    if (rect.width > 0) {
      el.style.display = 'inline-block';
      el.style.minWidth = `${Math.ceil(rect.width)}px`;
    }

    const duration = 1300;
    const start = performance.now();

    function frame(now) {
      const progress = Math.min((now - start) / duration, 1);
      // easeOutExpo-like curve
      const eased = 1 - Math.pow(1 - progress, 3);

      if (parsed.kind === 'decimal') {
        const val = (parsed.target * eased).toFixed(parsed.decimals);
        el.textContent = `${val}${parsed.suffix}`;
      } else {
        const current = Math.round(parsed.target * eased);
        const formatted = parsed.useComma ? current.toLocaleString('en-US') : String(current);
        el.textContent = `${formatted}${parsed.suffix}`;
      }

      if (progress < 1) {
        requestAnimationFrame(frame);
      } else {
        el.textContent = originalText;
        el.style.minWidth = '';
      }
    }

    requestAnimationFrame(frame);
  }

  function initHeroStatCountUp() {
    const statEls = document.querySelectorAll('.hero-trust-bar .trust-stat strong, .hero-trust-bar .rating-score');
    if (!statEls.length) return;

    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      return;
    }

    const obs = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            statEls.forEach((el) => animateHeroStatValue(el));
            observer.disconnect();
          }
        });
      },
      { threshold: 0.2 }
    );

    const trustBar = document.querySelector('.hero-trust-bar');
    if (trustBar) obs.observe(trustBar);
  }

  /* ========================================================================
     Dynamic Content Animations (Batches, Popular Courses & Finder Results)
     ======================================================================== */
  function animateDynamicBatchRows(container) {
    const rows = container.querySelectorAll('tbody tr');
    rows.forEach((row, idx) => {
      if (row.dataset.vnDynamicBound === '1') return;
      row.dataset.vnDynamicBound = '1';
      row.style.setProperty('--vn-delay', `${Math.min(idx * 65, 390)}ms`);
      row.classList.add('vn-dynamic-row-enter');
    });
  }

  function animateDynamicCards(container) {
    const cards = container.querySelectorAll('.popular-course-card, .finder-match-card, .finder-result-card, .program-card');
    cards.forEach((card, idx) => {
      if (card.dataset.vnBound === '1') return;
      registerTarget(card, 'fade-up', Math.min(idx * 85, 340));
      const img = card.querySelector('.popular-course-image');
      if (img) registerTarget(img, 'img-zoom', 0);
    });
  }

  function initDynamicObservers() {
    if (prefersReducedMotion || typeof MutationObserver !== 'function') return;

    const batchIds = ['panel-upcoming-batches', 'panel-ongoing-batches'];
    batchIds.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      animateDynamicBatchRows(el);
      const mo = new MutationObserver(() => animateDynamicBatchRows(el));
      mo.observe(el, { childList: true, subtree: true });
    });

    const cardContainerSelectors = ['.popular-course-grid', '#finder-matches-grid'];
    cardContainerSelectors.forEach((sel) => {
      const el = document.querySelector(sel);
      if (!el) return;
      animateDynamicCards(el);
      const mo = new MutationObserver(() => animateDynamicCards(el));
      mo.observe(el, { childList: true, subtree: false });
    });
  }

  /* ========================================================================
     Initialization & Fallback Safety Guarantee
     ======================================================================== */
  function init() {
    tagHomepageSections();
    initHeroStatCountUp();
    initDynamicObservers();

    // Safety fallback: ensure nothing below or near scroll fails to appear
    if ('IntersectionObserver' in window && !prefersReducedMotion) {
      window.setTimeout(() => {
        document.querySelectorAll('[data-vn-reveal]:not(.vn-revealed)').forEach((el) => {
          const rect = el.getBoundingClientRect();
          if (rect.top < window.innerHeight && rect.bottom > 0) {
            revealElement(el);
            if (revealObserver) revealObserver.unobserve(el);
          }
        });
      }, 600);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
