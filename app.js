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

  if (!reduced && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const art = document.querySelector('.frontispiece');
    addEventListener('pointermove', e => { if (art) art.style.transform = `translate3d(${((e.clientX / innerWidth) - .5) * 3}px,${((e.clientY / innerHeight) - .5) * 2}px,0)`; }, { passive: true });
  }
})();
