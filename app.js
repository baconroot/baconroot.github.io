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

  const repo = document.querySelector('#agent-kernel .repo-link');
  if (repo) {
    const stars = repo.querySelector('.repo-stars');
    const count = stars.querySelector('.star-count');
    const endpoint = 'https://api.github.com/repos' + new URL(repo.href).pathname;
    const interval = 90_000;
    let nextUpdate = 0;
    let timer;
    let pending = false;

    async function refreshStars() {
      clearTimeout(timer);
      if (document.hidden || pending) return;
      if (Date.now() < nextUpdate) {
        timer = setTimeout(refreshStars, nextUpdate - Date.now());
        return;
      }

      pending = true;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      nextUpdate = Date.now() + interval;
      try {
        const response = await fetch(endpoint, {
          credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal
        });
        if (response.status === 403 || response.status === 429) {
          const reset = response.headers.get('x-ratelimit-remaining') === '0'
            ? Number(response.headers.get('x-ratelimit-reset')) * 1000 : 0;
          const retry = Number(response.headers.get('retry-after')) * 1000;
          nextUpdate = Math.max(nextUpdate, reset || 0, Date.now() + (retry || 0));
          return;
        }
        if (!response.ok) return;
        const { stargazers_count: total } = await response.json();
        if (!Number.isSafeInteger(total) || total < 0) return;
        const formatted = total.toLocaleString('en-US');
        count.textContent = formatted;
        repo.setAttribute('aria-label', 'Agent-Kernel · GitHub · ' + formatted + ' Stars');
        stars.hidden = false;
      } catch {
        // Leave the repository link and any previously confirmed count intact.
      } finally {
        clearTimeout(timeout);
        pending = false;
        if (!document.hidden) timer = setTimeout(refreshStars, Math.max(0, nextUpdate - Date.now()));
      }
    }

    document.addEventListener('visibilitychange', refreshStars);
    window.addEventListener('pageshow', refreshStars);
    refreshStars();
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduced && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const art = document.querySelector('.frontispiece');
    addEventListener('pointermove', e => { if (art) art.style.transform = `translate3d(${((e.clientX / innerWidth) - .5) * 3}px,${((e.clientY / innerHeight) - .5) * 2}px,0)`; }, { passive: true });
  }
})();
