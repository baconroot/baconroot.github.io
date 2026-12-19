(() => {
  'use strict';
  const langButton = document.querySelector('.language');
  const translations = [];
  for (const [key, attribute] of [['en', 'textContent'], ['alt', 'alt'], ['label', 'ariaLabel']]) {
    document.querySelectorAll(`[data-${key}]`).forEach(node => {
      translations.push({ node, attribute, zh: node[attribute], en: node.dataset[key] });
    });
  }

  // Keep rich text in the document so switching languages preserves links and emphasis.
  const paragraphs = document.querySelectorAll('.bio[lang], .resume-copy[lang]');
  function setLanguage(english) {
    document.documentElement.lang = english ? 'en' : 'zh-CN';
    paragraphs.forEach(node => { node.hidden = node.lang !== document.documentElement.lang; });
    for (const { node, attribute, zh, en } of translations) {
      node[attribute] = english ? en : zh;
    }
    langButton.hidden = false;
    langButton.textContent = english ? '中' : 'EN';
    langButton.lang = english ? 'zh-CN' : 'en';
    langButton.setAttribute('aria-label', english ? '切换到中文' : 'Switch to English');
    document.title = english ? 'Peigen Liu · 刘沛根' : '刘沛根 · Peigen Liu';
  }

  if (langButton) {
    const sync = () => setLanguage(new URL(location.href).searchParams.get('lang') === 'en');
    sync();
    window.addEventListener('popstate', sync);
    langButton.addEventListener('click', () => {
      const english = document.documentElement.lang !== 'en';
      const next = new URL(location.href);
      if (english) next.searchParams.set('lang', 'en');
      else next.searchParams.delete('lang');
      if (next.protocol.startsWith('http')) history.replaceState(null, '', next);
      setLanguage(english);
    });
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduced && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const art = document.querySelector('.frontispiece');
    addEventListener('pointermove', e => { if (art) art.style.transform = `translate3d(${((e.clientX / innerWidth) - .5) * 3}px,${((e.clientY / innerHeight) - .5) * 2}px,0)`; }, { passive: true });
  }
})();
