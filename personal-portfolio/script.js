(() => {
  'use strict';

  const $ = (selector, parent = document) => parent.querySelector(selector);
  const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  const saveData = Boolean(navigator.connection && navigator.connection.saveData);
  document.documentElement.classList.toggle('reduced-motion', reducedMotion);
  document.documentElement.classList.toggle('save-data', saveData);

  /* Smooth scroll: Lenis when available, native fallback otherwise. */
  let lenis = null;
  if (!reducedMotion && !saveData && finePointer && typeof window.Lenis === 'function') {
    try {
      lenis = new window.Lenis({ duration: 1.0, smoothWheel: true, smoothTouch: false });
      const raf = (time) => {
        lenis.raf(time);
        requestAnimationFrame(raf);
      };
      requestAnimationFrame(raf);
    } catch (_) {
      lenis = null;
    }
  }

  const scrollToTarget = (target) => {
    if (!target) return;
    if (lenis) lenis.scrollTo(target, { offset: -88 });
    else target.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
  };

  /* Header, progress, back-to-top */
  const header = $('#topbar');
  const progress = $('.scroll-progress i');
  const backToTop = $('#backToTop');
  let scrollMax = 1;
  let scrollTicking = false;
  let headerScrolled = null;
  let topVisible = null;
  const measureScroll = () => {
    scrollMax = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  };
  const renderScroll = () => {
    scrollTicking = false;
    const y = window.scrollY;
    if (progress) progress.style.transform = `scaleX(${Math.min(1, y / scrollMax).toFixed(4)})`;
    const scrolled = y > 24;
    if (scrolled !== headerScrolled) { headerScrolled = scrolled; header?.classList.toggle('scrolled', scrolled); }
    const visible = y > 720;
    if (visible !== topVisible) { topVisible = visible; backToTop?.classList.toggle('visible', visible); }
  };
  const onScroll = () => {
    if (scrollTicking) return;
    scrollTicking = true;
    requestAnimationFrame(renderScroll);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => { measureScroll(); onScroll(); }, { passive: true });
  window.addEventListener('load', () => { measureScroll(); onScroll(); });
  measureScroll();
  renderScroll();
  backToTop?.addEventListener('click', () => scrollToTarget($('#home')));

  /* Mobile menu */
  const menuButton = $('#menu');
  const nav = $('#nav');
  const closeMenu = () => {
    nav?.classList.remove('open');
    menuButton?.setAttribute('aria-expanded', 'false');
    menuButton?.setAttribute('aria-label', 'Open menu');
  };
  menuButton?.addEventListener('click', () => {
    const open = nav?.classList.toggle('open');
    menuButton.setAttribute('aria-expanded', String(Boolean(open)));
    menuButton.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  });
  document.addEventListener('click', (event) => {
    if (!nav?.classList.contains('open')) return;
    if (!nav.contains(event.target) && !menuButton?.contains(event.target)) closeMenu();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeMenu();
  });

  /* Anchor navigation through Lenis when present */
  $$('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (event) => {
      const id = link.getAttribute('href');
      if (!id || id === '#') return;
      const target = document.querySelector(id);
      if (!target) return;
      event.preventDefault();
      closeMenu();
      scrollToTarget(target);
      history.replaceState(null, '', id);
    });
  });

  /* Reveal animations with IntersectionObserver fallback-safe defaults */
  const revealItems = $$('.reveal');
  if (reducedMotion || !('IntersectionObserver' in window)) {
    revealItems.forEach((item) => item.classList.add('is-visible'));
  } else {
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        revealObserver.unobserve(entry.target);
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -4% 0px' });
    revealItems.forEach((item, index) => {
      item.style.transitionDelay = `${Math.min(index % 4, 3) * 45}ms`;
      revealObserver.observe(item);
    });
  }

  /* Scrollspy */
  const spyLinks = $$('[data-spy]');
  const spySections = spyLinks
    .map((link) => document.getElementById(link.dataset.spy))
    .filter(Boolean);
  const setActiveSpy = (id) => {
    spyLinks.forEach((link) => link.classList.toggle('active', link.dataset.spy === id));
  };
  if ('IntersectionObserver' in window && spySections.length) {
    const spyObserver = new IntersectionObserver((entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible) setActiveSpy(visible.target.id);
    }, { rootMargin: '-28% 0px -58% 0px', threshold: [0.05, 0.25, 0.5] });
    spySections.forEach((section) => spyObserver.observe(section));
  }
  setActiveSpy('home');

  /* Project theatre rail active state + progress */
  const projectLinks = $$('[data-project-link]');
  const projectPanels = $$('[data-project]');
  const railProgress = $('.rail-line i');
  const setActiveProject = (key, index) => {
    projectLinks.forEach((link) => link.classList.toggle('active', link.dataset.projectLink === key));
    if (railProgress) railProgress.style.transform = `translateY(${index * 82}%)`;
  };
  if ('IntersectionObserver' in window && projectPanels.length) {
    const projectObserver = new IntersectionObserver((entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      const index = projectPanels.indexOf(visible.target);
      setActiveProject(visible.target.dataset.project, index);
    }, { rootMargin: '-24% 0px -52% 0px', threshold: [0.08, 0.3, 0.55] });
    projectPanels.forEach((panel) => projectObserver.observe(panel));
  }
  if (projectPanels[0]) setActiveProject(projectPanels[0].dataset.project, 0);

  /* Subtle 3D tilt, desktop fine-pointer only, rAF-throttled */
  if (!reducedMotion && !saveData && finePointer) {
    $$('.tilt-card').forEach((card) => {
      let frame = null;
      let rect = null;
      card.addEventListener('pointerenter', () => { rect = card.getBoundingClientRect(); });
      card.addEventListener('pointermove', (event) => {
        if (!rect) rect = card.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        if (frame) return;
        frame = requestAnimationFrame(() => {
          frame = null;
          card.style.transform = `perspective(1100px) rotateX(${(-y * 3).toFixed(2)}deg) rotateY(${(x * 4).toFixed(2)}deg) translateY(-2px)`;
        });
      });
      card.addEventListener('pointerleave', () => {
        if (frame) cancelAnimationFrame(frame);
        frame = null;
        rect = null;
        card.style.transform = '';
      });
    });
  }

  /* Certificate filmstrip */
  const rail = $('#credentialRail');
  const certCards = $$('[data-cert]');
  const certCurrent = $('#certCurrent');
  const certProgress = $('#certProgress');
  const certPrev = $('#certPrev');
  const certNext = $('#certNext');
  let certIndex = 0;

  const updateCertUI = () => {
    if (certCurrent) certCurrent.textContent = String(certIndex + 1).padStart(2, '0');
    if (certProgress) certProgress.style.transform = `scaleX(${((certIndex + 1) / Math.max(1, certCards.length)).toFixed(4)})`;
    if (certPrev) certPrev.disabled = certIndex <= 0;
    if (certNext) certNext.disabled = certIndex >= certCards.length - 1;
  };
  const goToCert = (index) => {
    certIndex = Math.max(0, Math.min(certCards.length - 1, index));
    if (rail && certCards[certIndex]) {
      rail.scrollTo({ left: certCards[certIndex].offsetLeft - rail.offsetLeft, behavior: reducedMotion ? 'auto' : 'smooth' });
    }
    updateCertUI();
  };
  certPrev?.addEventListener('click', () => goToCert(certIndex - 1));
  certNext?.addEventListener('click', () => goToCert(certIndex + 1));
  rail?.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') { event.preventDefault(); goToCert(certIndex - 1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); goToCert(certIndex + 1); }
  });
  if (rail && certCards.length) {
    let ticking = false;
    rail.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        let nearest = 0;
        let distance = Infinity;
        certCards.forEach((card, index) => {
          const delta = Math.abs((card.offsetLeft - rail.offsetLeft) - rail.scrollLeft);
          if (delta < distance) { distance = delta; nearest = index; }
        });
        certIndex = nearest;
        updateCertUI();
        ticking = false;
      });
    }, { passive: true });
  }
  updateCertUI();

  /* Project case-study data — preserved from the original portfolio */
  const data = {
    crownserve: {
      k: 'CROWNSERVE / HOSPITALITY INTELLIGENCE',
      title: 'CrownServe',
      lead: 'A connected hospitality operating platform designed around operations, management control and business intelligence.',
      body: `
        <p>CrownServe connects the guest experience to kitchen execution, management visibility and intelligence instead of treating each workflow as an isolated tool.</p>
        <ul>
          <li>Customer digital menu and ordering experience</li>
          <li>Chef / kitchen operational workflow</li>
          <li>Manager dashboard and operational monitoring</li>
          <li>Owner / HQ and multi-property direction</li>
          <li>Revenue, performance and slow-moving analysis</li>
          <li>Feedback and business intelligence direction</li>
        </ul>
        <p>The current product is actively being expanded toward backend architecture, centralized persistent data, authentication, multi-tenancy, realtime services and scalable analytics.</p>`,
      status: 'ACTIVE DEVELOPMENT · GITHUB PRIVATE',
      live: 'https://crownserve.onrender.com'
    },
    alrafiq: {
      k: 'AL RAFIQ / ISLAMIC KNOWLEDGE & ISLAH',
      title: 'AL RAFIQ',
      lead: 'Find the Daleel → Understand the Context → Reflect → Take Action.',
      body: `
        <p>AL RAFIQ is designed as a source-aware Islamic knowledge and Islah companion. Its core philosophy is evidence before explanation, context before conclusion, reflection before reaction, and action after understanding.</p>
        <ul>
          <li>Hadith of the Day and structured Hadith exploration</li>
          <li>Reference, grading and provenance awareness</li>
          <li>Context, explanation and practical reflection</li>
          <li>AI-assisted search grounded in an approved knowledge layer</li>
          <li>Save and text-to-speech workflows</li>
        </ul>
        <p>The project is currently in pre-production / quality-assurance and should not be presented as fully market-ready until source verification, AI grounding, security and real-device validation are complete.</p>`,
      status: 'PRIVATE · PRE-PRODUCTION / QA'
    },
    mass: {
      k: 'MASS / AI EXECUTIVE ASSISTANT',
      title: 'MASS',
      lead: 'AI-powered digital workflow management with tools, permissions and verification.',
      body: `
        <p>MASS is an AI Executive Assistant direction for managing authorized digital work on behalf of a user.</p>
        <ul>
          <li>Gmail and Google Calendar workflow direction</li>
          <li>Natural-language instructions</li>
          <li>Email classification, summarization and drafting</li>
          <li>Meeting scheduling and task automation</li>
          <li>Permission and approval engine</li>
          <li>AI memory, notifications and automation workflows</li>
        </ul>
        <p>The architecture direction includes a web dashboard, FastAPI layer, tool integrations, permission controls, action validation, database/audit logs and notifications.</p>`,
      status: 'PRIVATE · IN DEVELOPMENT'
    }
  };

  /* Accessible modal */
  const modal = $('#modal');
  const modalCard = $('.modal-card', modal || document);
  let lastFocused = null;

  const focusableInModal = () => modal
    ? $$('a[href]:not([hidden]), button:not([disabled]), [tabindex]:not([tabindex="-1"])', modal)
        .filter((el) => el.offsetParent !== null)
    : [];

  const openModal = (key, trigger) => {
    const item = data[key];
    if (!item || !modal) return;
    lastFocused = trigger || document.activeElement;
    $('#modalKicker').textContent = item.k;
    $('#modalTitle').textContent = item.title;
    $('#modalLead').textContent = item.lead;
    $('#modalBody').innerHTML = item.body;
    $('#modalStatus').textContent = item.status;
    const live = $('#modalLive');
    if (live) {
      live.hidden = !item.live;
      if (item.live) live.href = item.live;
    }
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('lock');
    lenis?.stop();
    $('.modal-close', modal)?.focus();
  };

  const closeModal = () => {
    if (!modal?.classList.contains('open')) return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('lock');
    lenis?.start();
    lastFocused?.focus?.();
  };

  $$('.read-more').forEach((button) => {
    button.addEventListener('click', () => openModal(button.dataset.modal, button));
  });
  $$('[data-close]').forEach((el) => el.addEventListener('click', closeModal));
  document.addEventListener('keydown', (event) => {
    if (!modal?.classList.contains('open')) return;
    if (event.key === 'Escape') closeModal();
    if (event.key !== 'Tab') return;
    const focusable = focusableInModal();
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  modalCard?.addEventListener('click', (event) => event.stopPropagation());

  /* Contact form: AJAX submit so visitors stay on the page and see a clear
     success/error message instead of a FormSubmit captcha/server-error page.
     No-JS fallback still posts to the form action. */
  const contactForm = $('#contactForm');
  if (contactForm) {
    const status = $('#formStatus', contactForm);
    const submitBtn = $('.btn-submit', contactForm);
    const originalBtn = submitBtn ? submitBtn.innerHTML : '';
    contactForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!contactForm.reportValidity()) return;
      const data = Object.fromEntries(new FormData(contactForm).entries());
      if (data._honey) return; // honeypot: silently drop bots
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Sending…'; }
      if (status) { status.textContent = ''; status.className = 'form-status'; }
      try {
        const res = await fetch('https://formsubmit.co/ajax/shaikhshahzebraza843@gmail.com', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(data),
        });
        const result = await res.json().catch(() => ({}));
        if (!res.ok || String(result.success) !== 'true') {
          throw new Error(result.message || 'Send failed');
        }
        contactForm.reset();
        if (status) {
          status.textContent = 'Message sent successfully. Shahzeb will reply by email.';
          status.classList.add('is-success');
        }
      } catch (_) {
        if (status) {
          status.textContent = 'Message could not be sent right now. Please email directly: shaikhshahzebraza843@gmail.com';
          status.classList.add('is-error');
        }
      } finally {
        if (submitBtn) { submitBtn.disabled = false; submitBtn.innerHTML = originalBtn; }
      }
    });
  }
})();
