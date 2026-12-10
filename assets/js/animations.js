/* ==========================================================================
   VetNova – Website-Wide Scroll-Reveal, Stat Count-Up, Marquee & Dynamic Controller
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
        threshold: 0.08,
        rootMargin: '0px 0px -32px 0px'
      }
    );

    return revealObserver;
  }

  function registerTarget(el, type, delayMs) {
    if (!el || el.dataset.vnBound === '1') return;
    // Skip elements explicitly hidden (e.g. display:none cards waiting for filter)
    el.dataset.vnBound = '1';
    el.setAttribute('data-vn-reveal', type || 'fade-up');
    if (typeof delayMs === 'number' && delayMs > 0) {
      el.style.setProperty('--vn-delay', `${delayMs}ms`);
    }

    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      revealElement(el);
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.height > 0 && rect.top < window.innerHeight * 0.96 && rect.bottom > 0) {
      requestAnimationFrame(() => revealElement(el));
      return;
    }

    const obs = ensureObserver();
    if (obs) obs.observe(el);
  }

  function staggerList(nodes, type, stepMs, maxDelayMs) {
    const step = stepMs || (window.innerWidth <= 768 ? 70 : 85);
    const cap = maxDelayMs || 420;
    nodes.forEach((node, idx) => {
      registerTarget(node, type, Math.min(idx * step, cap));
    });
  }

  function tagSectionsAndElements() {
    // 1. Section headings, eyebrows & lead descriptions across all pages
    document
      .querySelectorAll(
        '.section-head .eyebrow, .section-head h2, .section-head p, ' +
        '.popular-course-header-copy .popular-course-eyebrow, .popular-course-header-copy .popular-course-title, .popular-course-header-copy .popular-course-desc, ' +
        '.faq-left-col .eyebrow, .faq-left-col h2, .faq-left-col .faq-description, ' +
        '.single-section-head .eyebrow, .single-section-head h2, .single-section-head p'
      )
      .forEach((el, idx) => {
        const parent = el.parentElement;
        const pos = parent ? Array.from(parent.children).indexOf(el) : idx;
        registerTarget(el, 'fade-up', Math.min(Math.max(pos, 0) * 65, 195));
      });

    // 2. Two-column & split layouts (gentle left/right reveal on desktop, fade-up on mobile)
    document.querySelectorAll('.two-column-layout').forEach((layout) => {
      const children = Array.from(layout.children);
      if (children[0]) registerTarget(children[0], 'fade-left', 0);
      if (children[1]) registerTarget(children[1], 'fade-right', 90);
    });

    // 3. Summary & USP stat strips
    staggerList(document.querySelectorAll('.usp-stats-container .usp-stat-item'), 'fade-up', 80);
    staggerList(document.querySelectorAll('.program-summary-bar .summary-item'), 'fade-up', 75);

    // 4. Pathway, Programme, Course & Blog cards (staggered fade-up)
    staggerList(document.querySelectorAll('#who-should-apply .path-card'), 'fade-up', 90);
    staggerList(document.querySelectorAll('#popular-courses .popular-course-card'), 'fade-up', 85, 340);
    staggerList(document.querySelectorAll('.program-card'), 'fade-up', 85, 360);
    staggerList(document.querySelectorAll('.blog-card'), 'fade-up', 85, 360);

    // 5. Why Choose VetNova, Partnerships, Advisory & Feature grids (subtle scale + fade-up)
    staggerList(document.querySelectorAll('#why-choose-vetnova .trust-signal-card'), 'fade-scale', 90);
    staggerList(document.querySelectorAll('#industry-partners .partner-compact-card'), 'fade-scale', 80);
    staggerList(document.querySelectorAll('.partner-benefit-card, .partner-area-card, .partner-model-card, .partner-persona-card, .collaboration-domain-card, .partner-logo-card'), 'fade-scale', 85, 425);
    staggerList(document.querySelectorAll('.advisor-card, .expert-card'), 'fade-up', 90, 420);
    staggerList(document.querySelectorAll('.feature-card-item, .approach-card, .mission-vision-card, .core-value-card, .facility-feature-card, .facility-main-card, .facility-side-card, .gallery-item-card, .resource-card, .wi-card, .wi-impact-card, .workshop-highlight-card, .workshop-spotlight-card, .contact-card-item, .single-batch-card, .ba-card, .clarity-item, .level-card, .grade-card, .ps-outcome-item'), 'fade-up', 80, 400);

    // 6. Curriculum accordion items, FAQ items, CTA banners & Form cards
    staggerList(document.querySelectorAll('.curriculum-list .curriculum-item'), 'fade-up', 80, 320);
    staggerList(document.querySelectorAll('#faq .faq-item, .faq-accordion .faq-item'), 'fade-up', 65, 325);
    document
      .querySelectorAll('.dark-cta-card, .popular-course-cta-card, .partner-compact-cta-wrap, .finder-progress, .contact-form-card, .persona-inquiry-box, .single-batch-card')
      .forEach((el) => registerTarget(el, 'fade-up', 60));

    // 7. Images inside content/card frames (gentle zoom-in scale 1.07 -> 1)
    document
      .querySelectorAll(
        '#who-should-apply .path-card .photo img, ' +
        '#popular-courses .popular-course-image, ' +
        '.program-card .program-card-media img, ' +
        '.blog-card .blog-card-media img, ' +
        '.advisor-card .advisor-photo img, ' +
        '.facility-main-card img, .facility-side-card img, ' +
        '.gallery-item-card img, .two-column-media img, ' +
        '.wi-card-media img, .ba-card img'
      )
      .forEach((img) => registerTarget(img, 'img-zoom', 0));
  }

  /* ========================================================================
     Continuous Horizontal Marquee Initializer (Seamless + Pause on Hover)
     ======================================================================== */
  function initMarquees() {
    if (prefersReducedMotion) return;

    const wrappers = document.querySelectorAll('.expertise-marquee-wrapper, [data-vn-marquee]');
    wrappers.forEach((wrapper) => {
      if (wrapper.dataset.vnMarqueeInit === '1') return;
      const track = wrapper.querySelector('.expertise-chips-track, .vn-marquee-track');
      if (!track || track.children.length < 3) return;

      wrapper.dataset.vnMarqueeInit = '1';
      const originalItems = Array.from(track.children);
      originalItems.forEach((node) => {
        const clone = node.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        track.appendChild(clone);
      });
      track.classList.add('vn-marquee-track');
      wrapper.classList.add('vn-marquee-active');
    });
  }

  /* ========================================================================
     Genuine Numerical Stats Count-Up Animation
     ======================================================================== */
  function parseStatText(rawText) {
    const text = (rawText || '').trim();

    const ratingMatch = text.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+)$/);
    if (ratingMatch) {
      return {
        kind: 'decimal',
        target: parseFloat(ratingMatch[1]),
        decimals: (ratingMatch[1].split('.')[1] || '').length,
        suffix: ` / ${ratingMatch[2]}`
      };
    }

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

  function animateStatValue(el) {
    if (!el || el.dataset.vnCountDone === '1') return;
    el.dataset.vnCountDone = '1';

    const originalText = el.textContent.trim();
    const parsed = parseStatText(originalText);
    if (!parsed || isNaN(parsed.target)) return;

    if (prefersReducedMotion) {
      el.textContent = originalText;
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.width > 0) {
      el.style.display = 'inline-block';
      el.style.minWidth = `${Math.ceil(rect.width)}px`;
    }

    const duration = 1250;
    const start = performance.now();

    function frame(now) {
      const progress = Math.min((now - start) / duration, 1);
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

  function initStatCountUps() {
    if (prefersReducedMotion || !('IntersectionObserver' in window)) return;

    // 1. Homepage Hero Proof Bar
    const trustBar = document.querySelector('.hero-trust-bar');
    if (trustBar) {
      const statEls = trustBar.querySelectorAll('.trust-stat strong, .rating-score');
      if (statEls.length) {
        const heroObs = new IntersectionObserver(
          (entries, obs) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                statEls.forEach((el) => animateStatValue(el));
                obs.disconnect();
              }
            });
          },
          { threshold: 0.2 }
        );
        heroObs.observe(trustBar);
      }
    }

    // 2. Any dedicated stat number elements (e.g. .stat-number, .about-stat-num) that are pure numeric values
    const extraStats = document.querySelectorAll('.stat-number, .about-stat-num, .trust-signal-highlight[data-editable-stat="practical-learning"]');
    if (extraStats.length) {
      const statObs = new IntersectionObserver(
        (entries, obs) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              animateStatValue(entry.target);
              obs.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.25 }
      );
      extraStats.forEach((el) => statObs.observe(el));
    }
  }

  /* ========================================================================
     Dynamic Content Animations (Batches, Programmes, Finder, Blogs, Faculty)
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

  function animateDynamicContainerCards(container) {
    const cards = container.querySelectorAll(
      '.popular-course-card, .finder-match-card, .program-card, .blog-card, .partner-logo-card, .expert-card, .curriculum-item'
    );
    cards.forEach((card, idx) => {
      if (card.dataset.vnBound === '1') return;
      registerTarget(card, 'fade-up', Math.min(idx * 80, 320));
      const img = card.querySelector('img');
      if (img && !img.closest('.expert-header')) {
        registerTarget(img, 'img-zoom', 0);
      }
    });
  }

  function initDynamicObservers() {
    if (prefersReducedMotion || typeof MutationObserver !== 'function') return;

    ['panel-upcoming-batches', 'panel-ongoing-batches'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      animateDynamicBatchRows(el);
      const mo = new MutationObserver(() => animateDynamicBatchRows(el));
      mo.observe(el, { childList: true, subtree: true });
    });

    const cardContainers = [
      '.popular-course-grid',
      '#finder-matches-grid',
      '#programs-dynamic-grid',
      '#related-programs-grid',
      '#blog-dynamic-grid',
      '.blog-cards-grid',
      '#cms-partner-logos-grid',
      '#faculty-experts .faculty-cards-grid',
      '#three-stage-syllabus-container'
    ];

    cardContainers.forEach((sel) => {
      const el = document.querySelector(sel);
      if (!el) return;
      animateDynamicContainerCards(el);
      const mo = new MutationObserver(() => animateDynamicContainerCards(el));
      mo.observe(el, { childList: true, subtree: true });
    });
  }

  /* ========================================================================
     Initialization & Visibility Safety Guarantee
     ======================================================================== */
  function revealVisibleElementsFallback() {
    document.querySelectorAll('[data-vn-reveal]:not(.vn-revealed)').forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.height > 0 && rect.top < window.innerHeight && rect.bottom > 0) {
        revealElement(el);
        if (revealObserver) revealObserver.unobserve(el);
      }
    });
  }

  function init() {
    tagSectionsAndElements();
    initMarquees();
    initStatCountUps();
    initDynamicObservers();

    if ('IntersectionObserver' in window && !prefersReducedMotion) {
      window.setTimeout(revealVisibleElementsFallback, 550);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
