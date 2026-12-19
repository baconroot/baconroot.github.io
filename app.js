(() => {
  'use strict';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Progress line. It turns the long CV into a readable scroll ritual.
  const progress = document.querySelector('#progress-bar');
  const updateProgress = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    if (progress) progress.style.width = `${max > 0 ? (scrollY / max) * 100 : 0}%`;
  };
  addEventListener('scroll', updateProgress, { passive: true });
  addEventListener('resize', updateProgress, { passive: true });
  updateProgress();

  // Small star field on the night outside the parchment sheet.
  const canvas = document.querySelector('#starfield');
  if (canvas && !reduce) {
    const ctx = canvas.getContext('2d');
    const stars = Array.from({ length: 90 }, (_, i) => ({
      x: (i * 83.7) % 100,
      y: (i * 47.3) % 100,
      r: i % 7 === 0 ? 1.4 : .65,
      phase: i * .7
    }));
    const paint = t => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const w = canvas.width = innerWidth * dpr;
      const h = canvas.height = innerHeight * dpr;
      canvas.style.width = `${innerWidth}px`; canvas.style.height = `${innerHeight}px`;
      ctx.clearRect(0, 0, w, h);
      stars.forEach(star => {
        const alpha = .18 + .26 * (Math.sin(t * .001 + star.phase) + 1) / 2;
        ctx.fillStyle = `rgba(226, 198, 139, ${alpha})`;
        ctx.beginPath(); ctx.arc(star.x / 100 * w, star.y / 100 * h, star.r * dpr, 0, Math.PI * 2); ctx.fill();
      });
      requestAnimationFrame(paint);
    };
    requestAnimationFrame(paint);
  }

  // Mobile navigation.
  const menuButton = document.querySelector('.menu-button');
  const mobileNav = document.querySelector('#mobile-nav');
  if (menuButton && mobileNav) {
    const close = () => { mobileNav.hidden = true; menuButton.setAttribute('aria-expanded', 'false'); };
    menuButton.addEventListener('click', () => {
      const open = mobileNav.hidden;
      mobileNav.hidden = !open;
      menuButton.setAttribute('aria-expanded', String(open));
    });
    mobileNav.querySelectorAll('a').forEach(a => a.addEventListener('click', close));
    addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  }

  // School shields have a quiet physical interaction, like turning a card in a book.
  document.querySelectorAll('.flip-card').forEach(card => {
    const flip = () => card.classList.toggle('is-flipped');
    card.addEventListener('click', flip);
    card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
  });

  // Reveal the long research archive only when requested.
  const more = document.querySelector('#research-more');
  const moreButton = document.querySelector('.show-more');
  if (more && moreButton) {
    moreButton.addEventListener('click', () => {
      const open = moreButton.getAttribute('aria-expanded') === 'true';
      moreButton.setAttribute('aria-expanded', String(!open));
      more.classList.toggle('is-open', !open);
      moreButton.querySelector('.show-more-label').textContent = open ? '展开全部科研项目' : '收起科研项目';
      moreButton.querySelector('.show-more-icon').textContent = open ? '↓' : '↑';
    });
  }

  // Keep the copy readable on a long page. The button only changes emphasis, never hides the CV text.
  document.querySelectorAll('.copy-toggle').forEach(button => {
    button.addEventListener('click', () => {
      const card = button.closest('.research-card');
      const open = card.classList.toggle('is-open');
      button.setAttribute('aria-expanded', String(open));
      button.firstChild.textContent = open ? '收起摘要 ' : '展开摘要 ';
    });
  });

  // Desktop cards respond to the pointer with a restrained paper tilt.
  if (!reduce && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.querySelectorAll('[data-tilt]').forEach(card => {
      card.addEventListener('pointermove', e => {
        const rect = card.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width - .5;
        const y = (e.clientY - rect.top) / rect.height - .5;
        card.style.transform = `perspective(900px) rotateX(${(-y * 2.4).toFixed(2)}deg) rotateY(${(x * 3.2).toFixed(2)}deg) translateZ(0)`;
      });
      card.addEventListener('pointerleave', () => { card.style.transform = ''; });
    });
    const art = document.querySelector('[data-parallax]');
    addEventListener('pointermove', e => {
      if (!art) return;
      const x = (e.clientX / innerWidth - .5) * 5;
      const y = (e.clientY / innerHeight - .5) * 3;
      art.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
    }, { passive: true });
  }

  // Section headings are revealed one at a time, while remaining visible without JS.
  const reveal = [...document.querySelectorAll('.section-block, .school-card, .research-card, .experience-item, .honor-panel')];
  if (!reduce && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); }
    }), { rootMargin: '0px 0px -9% 0px', threshold: .08 });
    reveal.forEach(el => observer.observe(el));
  } else reveal.forEach(el => el.classList.add('is-visible'));
})();
