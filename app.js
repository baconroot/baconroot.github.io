(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const langButton = document.querySelector('.language');
  const texts = [];
  for (const [key, attribute] of [['en', 'textContent'], ['alt', 'alt']]) {
    document.querySelectorAll(`[data-${key}]`).forEach(node => texts.push({ node, attribute, zh: node[attribute], en: node.dataset[key] }));
  }
  function setLanguage(english) {
    document.documentElement.lang = english ? 'en' : 'zh-CN';
    texts.forEach(({ node, attribute, zh, en }) => { node[attribute] = english ? en : zh; });
    if (langButton) {
      langButton.hidden = false;
      langButton.textContent = english ? '中' : 'EN';
      langButton.setAttribute('aria-label', english ? '切换到中文' : 'Switch to English');
    }
    document.title = english ? 'Peigen Liu · 刘沛根' : '刘沛根 · Peigen Liu';
  }
  setLanguage(new URL(location.href).searchParams.get('lang') === 'en');
  langButton?.addEventListener('click', () => {
    const english = document.documentElement.lang !== 'en';
    setLanguage(english);
    const next = new URL(location.href);
    if (english) next.searchParams.set('lang', 'en'); else next.searchParams.delete('lang');
    history.replaceState(null, '', next);
  });

  const canvas = document.querySelector('#starfield');
  if (canvas && !reduced) {
    const ctx = canvas.getContext('2d');
    const stars = Array.from({ length: 70 }, (_, i) => ({ x: (i * 89) % 100, y: (i * 47) % 100, r: i % 9 ? .6 : 1.2, phase: i * .8 }));
    const paint = t => {
      const dpr = Math.min(devicePixelRatio || 1, 2); const w = canvas.width = innerWidth * dpr; const h = canvas.height = innerHeight * dpr;
      canvas.style.width = `${innerWidth}px`; canvas.style.height = `${innerHeight}px`; ctx.clearRect(0, 0, w, h);
      stars.forEach(s => { ctx.fillStyle = `rgba(226,198,139,${.12 + .25 * (Math.sin(t * .001 + s.phase) + 1) / 2})`; ctx.beginPath(); ctx.arc(s.x / 100 * w, s.y / 100 * h, s.r * dpr, 0, Math.PI * 2); ctx.fill(); });
      requestAnimationFrame(paint);
    };
    requestAnimationFrame(paint);
  }

  document.querySelectorAll('.flip-card').forEach(card => {
    const toggle = () => card.classList.toggle('is-flipped');
    card.addEventListener('click', toggle);
    card.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  });
  const more = document.querySelector('#research-more'); const moreButton = document.querySelector('.show-more');
  moreButton?.addEventListener('click', () => {
    const open = moreButton.getAttribute('aria-expanded') === 'true';
    moreButton.setAttribute('aria-expanded', String(!open)); more?.classList.toggle('is-open', !open);
    const label = moreButton.querySelector('span'); if (label) label.textContent = open ? '更多研究' : '收起研究';
  });
  if (!reduced && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const art = document.querySelector('.frontispiece');
    addEventListener('pointermove', e => { if (art) art.style.transform = `translate3d(${((e.clientX / innerWidth) - .5) * 3}px,${((e.clientY / innerHeight) - .5) * 2}px,0)`; }, { passive: true });
  }
})();
