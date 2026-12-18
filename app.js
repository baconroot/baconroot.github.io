(() => {
  const button = document.querySelector('.language');
  if (!button) return;

  // Keep the original Chinese text in the HTML for readers without scripts.
  const strings = [];
  for (const [key, attribute] of [['en', 'textContent'], ['alt', 'alt'], ['label', 'ariaLabel']]) {
    document.querySelectorAll('[data-' + key + ']').forEach(node => {
      strings.push({ node, attribute, zh: node[attribute], en: node.dataset[key] });
    });
  }
  function setLanguage(english) {
    document.documentElement.lang = english ? 'en' : 'zh-CN';
    for (const { node, attribute, zh, en } of strings) {
      node[attribute] = english ? en : zh;
    }
    button.textContent = english ? '中' : 'EN';
    button.setAttribute('aria-label', english ? '切换到中文' : 'Switch to English');
    button.lang = english ? 'zh-CN' : 'en';
    document.title = english ? 'Peigen Liu · 刘沛根' : '刘沛根 · Peigen Liu';
  }
  function syncLanguage() {
    const english = new URL(location.href).searchParams.get('lang') === 'en';
    if (english !== (document.documentElement.lang === 'en') || button.hidden) setLanguage(english);
  }
  syncLanguage();
  window.addEventListener('popstate', syncLanguage);
  button.hidden = false;
  button.addEventListener('click', () => {
    const english = document.documentElement.lang !== 'en';
    setLanguage(english);
    // Preserve the section when sharing a link to either language.
    const next = new URL(location.href);
    if (english) next.searchParams.set('lang', 'en');
    else next.searchParams.delete('lang');
    if (next.protocol.startsWith('http')) history.replaceState(null, '', next);
  });
})();
