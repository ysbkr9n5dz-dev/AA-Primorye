/* Переход «карточка города → страница города» и обратно: одно и то же фото на двух страницах
   получает общее имя, а браузер сам плавно превращает одно в другое. Браузеры без поддержки
   просто открывают страницу. Подключается в <head> без defer: pagereveal случается до первого кадра. */
(() => {
  const NAME = 'city-photo';
  const isList = p => /^\/cities\/?$/.test(p);
  const path = u => { try { return new URL(u).pathname; } catch (e) { return ''; } };
  /* here — эта страница, there — вторая страница перехода */
  function photo(here, there) {
    if (isList(here)) return [...document.querySelectorAll('.city-card-ph')].find(a => a.pathname === there);
    if (isList(there)) return document.querySelector('.city-hero:not(.city-hero-group,.city-hero-map)');
  }
  function mark(vt, here, there) {
    const el = photo(here, there);
    if (!el) return vt.skipTransition(); /* остальные переходы между страницами — как раньше, без анимации */
    el.style.viewTransitionName = NAME;
    vt.finished.finally(() => { el.style.viewTransitionName = ''; });
  }
  addEventListener('pageswap', e => { if (e.viewTransition && e.activation?.entry) mark(e.viewTransition, location.pathname, path(e.activation.entry.url)); });
  addEventListener('pagereveal', e => { if (e.viewTransition) mark(e.viewTransition, location.pathname, path(window.navigation?.activation?.from?.url)); });
})();
